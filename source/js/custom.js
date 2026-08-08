/* ============================================================
   Pigeon's Blog — 清爽科技感自定义脚本
   Butterfly 5.7.0 深度魔改 · 由 inject.bottom 加载
   版本：1.0.0
   ============================================================ */
(function () {
  'use strict';

  var SITE = {
    avatar: '/images/avatar.jpg'
  };

  /* ----------------------------------------------------------
     1. 首页 Hero 增强
     策略：
       a. 已有 full_page hero（#site-info）→ 注入头像 + 快捷入口
       b. 没有 hero → 在内容区上方创建完整 hero 块
     ---------------------------------------------------------- */
  function injectHero() {
    var isHome = window.location.pathname === '/' || window.location.pathname === '/index.html';
    if (!isHome) return;

    var avatarHtml = '<div id="hero-avatar"><img src="' + SITE.avatar + '" alt="avatar"></div>';
    var quickLinksHtml =
      '<div id="hero-quick-links">' +
      '  <a class="hero-link-card" href="/archives/"><i class="fas fa-book-open"></i> OI 笔记</a>' +
      '  <a class="hero-link-card" href="/categories/"><i class="fas fa-heart"></i> 二次元杂谈</a>' +
      '  <a class="hero-link-card" href="/about/"><i class="fas fa-user-astronaut"></i> 关于我</a>' +
      '</div>';

    var siteInfo = document.querySelector('#page-header.full_page #site-info');

    if (siteInfo) {
      // 情况 a：已有 hero 结构，注入头像和快捷入口
      var titleEl = siteInfo.querySelector('#site-title');
      if (titleEl) titleEl.insertAdjacentHTML('beforebegin', avatarHtml);

      var socialEl = siteInfo.querySelector('#site_social_icons');
      var insertTarget = socialEl || siteInfo.querySelector('#scroll-down');
      if (insertTarget) {
        insertTarget.insertAdjacentHTML('beforebegin', quickLinksHtml);
      } else {
        siteInfo.insertAdjacentHTML('beforeend', quickLinksHtml);
      }
      return;
    }

    // 情况 b：创建完整 hero 块
    var bodyWrap = document.querySelector('#body-wrap');
    if (!bodyWrap) return;

    var hero = document.createElement('div');
    hero.id = 'custom-hero';
    hero.innerHTML =
      '<div class="custom-hero-inner">' +
      '  <div id="hero-avatar"><img src="' + SITE.avatar + '" alt="avatar"></div>' +
      '  <h1 class="custom-hero-title">' + (window.BLOG_CONFIG ? window.BLOG_CONFIG.title : 'Pigeon\'s Blog') + '</h1>' +
      '  <p class="custom-hero-subtitle">写写 OI，聊聊二次元</p>' +
      quickLinksHtml +
      '  <div class="custom-hero-scroll"><i class="fas fa-angle-double-down"></i></div>' +
      '</div>';

    bodyWrap.insertBefore(hero, bodyWrap.querySelector('#content-inner'));

    var sub = hero.querySelector('.custom-hero-subtitle');
    if (sub) typeWriter(sub);
  }

  /* 打字机效果 */
  function typeWriter(el) {
    var text = el.textContent;
    var i = 0;
    el.textContent = '';
    el.classList.add('typing');
    (function next() {
      if (i <= text.length) {
        el.textContent = text.slice(0, i++);
        setTimeout(next, 90 + Math.random() * 40);
      }
    })();
  }

  /* ----------------------------------------------------------
     2. 滚动渐入动画
     ---------------------------------------------------------- */
  function initScrollAnim() {
    var items = document.querySelectorAll('#recent-posts .recent-post-item, #aside-content .card-widget');

    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(items, function (el) { el.classList.add('anim-in'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('anim-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    Array.prototype.forEach.call(items, function (el, idx) {
      el.classList.add('anim-item');
      el.style.transitionDelay = (idx % 4) * 60 + 'ms';
      io.observe(el);
    });
  }

  /* ----------------------------------------------------------
     3. 页面切换后重新初始化
     ---------------------------------------------------------- */
  function init() {
    injectHero();
    initScrollAnim();
  }

  // 点击粒子：全局只初始化一次（避免 pjax 重复监听）
  var particlesInitialized = false;

  document.addEventListener('DOMContentLoaded', function () {
    init();
    initParticleBackground();
    if (!particlesInitialized) {
      particlesInitialized = true;
      initClickParticles();
    }
  });

  document.addEventListener('pjax:complete', function () {
    var oldHero = document.querySelector('#custom-hero');
    if (oldHero) oldHero.remove();
    // 若 full_page hero 被替换过，重新清理注入元素（pjax 后 DOM 已刷新）
    var injectedAvatar = document.querySelector('#page-header.full_page #site-info #hero-avatar');
    var injectedLinks = document.querySelector('#page-header.full_page #site-info #hero-quick-links');
    if (injectedAvatar) injectedAvatar.remove();
    if (injectedLinks) injectedLinks.remove();
    init();
  });

  /* ----------------------------------------------------------
     4. 粒子背景（canvas-nest）· 仅桌面端动态加载
     移动端不加载以减少卡顿；PC 端降低粒子数提升流畅度
     ---------------------------------------------------------- */
  function initParticleBackground() {
    // 移动端（<768px）或已设置 prefers-reduced-motion 则跳过
    var isMobile = window.innerWidth < 768;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isMobile || reduced) return;

    var script = document.createElement('script');
    script.src = '/js/canvas-nest.min.js';
    script.setAttribute('color', '88,144,255');
    script.setAttribute('opacity', '0.4');
    script.setAttribute('zIndex', '-1');
    script.setAttribute('count', '70');
    script.setAttribute('defer', '');
    document.head.appendChild(script);
  }

  /* ----------------------------------------------------------
     5. 点击粒子火花（Canvas）
     在点击位置迸发蓝色科技感粒子，约 0.6s 渐隐消失
     ---------------------------------------------------------- */
  function initClickParticles() {
    var canvas, ctx, particles;
    var raf = null;
    // 移动端降低粒子数量，提升流畅度
    var isMobile = window.innerWidth < 768;

    function getThemeColor() {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      return dark ? '#4DA3FF' : '#1E90FF';
    }

    function createCanvas() {
      if (canvas) return;
      canvas = document.createElement('canvas');
      canvas.id = 'click-particles';
      canvas.style.cssText =
        'position:fixed;top:0;left:0;width:100%;height:100%;' +
        'pointer-events:none;z-index:99999;';
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d');
      particles = [];
      resize();
      window.addEventListener('resize', resize);
    }

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth * window.devicePixelRatio;
      canvas.height = window.innerHeight * window.devicePixelRatio;
      ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    }

    function burst(x, y) {
      var count = isMobile ? 6 + Math.floor(Math.random() * 3) : 10 + Math.floor(Math.random() * 4);
      var baseColor = getThemeColor();
      for (var i = 0; i < count; i++) {
        var angle = Math.random() * Math.PI * 2;
        var speed = isMobile ? 1.2 + Math.random() * 2.5 : 1.5 + Math.random() * 3.5;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          size: isMobile ? 1.2 + Math.random() * 1.8 : 1.5 + Math.random() * 2.5,
          life: 1,
          decay: 0.015 + Math.random() * 0.02,
          color: Math.random() < 0.75 ? baseColor : (Math.random() < 0.5 ? '#FFFFFF' : '#7EBFFF')
        });
      }
      if (!raf) loop();
    }

    function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var alive = false;
      for (var i = particles.length - 1; i >= 0; i--) {
        var p = particles[i];
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += 0.06; // 轻微重力
        p.x += p.vx;
        p.y += p.vy;
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
        alive = true;
      }
      if (alive) {
        raf = requestAnimationFrame(loop);
      } else {
        raf = null;
      }
    }

    document.addEventListener('click', function (e) {
      createCanvas();
      burst(e.clientX, e.clientY);
    });
  }

  /* ----------------------------------------------------------
     6. Service Worker 注册（PWA）
     ---------------------------------------------------------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {
        /* 注册失败不影响正常浏览 */
      });
    });
  }
})();
