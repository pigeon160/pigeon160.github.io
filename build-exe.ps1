$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "==> 1/3 打包 exe (pkg)..."
npx pkg .

if ($LASTEXITCODE -ne 0) { Write-Host "pkg 打包失败"; exit 1 }

$exe = Join-Path $root "dist\pigeon-blog.exe"
if (-not (Test-Path $exe)) {
  $exe = (Get-ChildItem -Path (Join-Path $root "dist") -Filter "*.exe" | Select-Object -First 1).FullName
  if (-not $exe) { Write-Host "未找到生成的 exe"; exit 1 }
}

$final = Join-Path $root "PigeonBlog.exe"

Write-Host "==> 2/3 修改 PE 头为 GUI 子系统（无黑窗）..."
try {
  $fs = [System.IO.File]::Open($exe, [System.IO.FileMode]::Open, [System.IO.FileAccess]::ReadWrite)
  try {
    $br = New-Object System.IO.BinaryReader($fs)
    $fs.Position = 0x3C
    $peOffset = $br.ReadInt32()
    $fs.Position = $peOffset + 0x18
    $subsystemOffset = $peOffset + 0x5C
    $fs.Position = $subsystemOffset
    $subsystem = $br.ReadUInt16()
    Write-Host "    当前 Subsystem: $subsystem (3=Console)"
    if ($subsystem -ne 2) {
      $fs.Position = $subsystemOffset
      $bw = New-Object System.IO.BinaryWriter($fs)
      $bw.Write([UInt16]2)
      Write-Host "    已改为 Subsystem: 2 (GUI)"
    } else {
      Write-Host "    已是 GUI 子系统"
    }
  } finally {
    $br.Dispose()
    $fs.Dispose()
  }
} catch {
  Write-Host "    修改 PE 头失败: $($_.Exception.Message)（不影响功能，仅会有黑色控制台窗口）"
}

Copy-Item -Path $exe -Destination $final -Force

Write-Host "==> 3/3 完成"
Write-Host "输出: $final"
Write-Host ""
Write-Host "使用说明:"
Write-Host "  1. 双击 PigeonBlog.exe 即可启动博客并自动打开浏览器"
Write-Host "  2. content/ 与 config.json 会生成在 exe 所在目录"
Write-Host "  3. 网页内点「部署到 GitHub」即可一键发布"
