export interface SiteConfig {
  name: string;
  author: string;
  tagline: string;
  description: string;
  avatar: string;
  url: string;
  repoUrl: string;
  locale: string;
  social: {
    // 留空字符串即可自动隐藏对应图标，不留死链
    github: string;
    email: string;
  };
}

export const SITE: SiteConfig = {
  name: 'pigeon的拟态日常',
  author: 'Pigeon',
  tagline: '算法竞赛 · 数论交互 · 静态数字花园',
  description: '请输入文本',
  avatar: '/avatar.jpg',
  url: 'https://pigeon-blog-4es.pages.dev',
  repoUrl: 'https://github.com/pigeon160/pigeon160.github.io',
  locale: 'zh-CN',
  social: {
    github: 'https://github.com/pigeon160',
    email: '',
  },
};
