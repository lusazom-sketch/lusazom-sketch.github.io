// ============================================================
// 站点配置文件 —— 以后做出满意的作品，往 works 里加一条即可
// ============================================================

window.SITE_DATA = {
  handle: "INDEX",
  location: "GMT+8",
  year: "2026",

  hero: {
    kicker: "TOOLS · EXPERIMENTS · FRAGMENTS",
    titleLine1: "FOAM &",
    titleLine2: "SYNTAX.",
    statement: "一些正在打磨的程序化脚本、交互实验与小工具。陆续整理中。",
    ctaPrimary: { label: "浏览目录", href: "#works" },
    ctaSecondary: { label: "GitHub", href: "https://github.com/lusazom-sketch" }
  },

  // 等做出真正满意的作品再逐条添加；留空时页面会自动显示极简“整理中”状态
  works: [
    {
      id: "01",
      type: "EXPERIMENT",
      year: "2026",
      status: "LIVE",
      title: "宁息 SOMNIA",
      subtitle: "临床级午夜助眠与梦境建档中心",
      desc: "单文件纯前端交互网页实验，打开即用。",
      tags: ["HTML", "Interactive"],
      link: "./ningxi/"
    },
    {
      id: "02",
      type: "EXPERIMENT",
      year: "2026",
      status: "LIVE",
      title: "幸福里智慧社区",
      subtitle: "物业综合服务门户",
      desc: "单文件纯前端交互网页实验，打开即用。",
      tags: ["HTML", "Interactive"],
      link: "./xingfuli/"
    }
  ],

  // 底部外链
  links: [
    { label: "GitHub", href: "https://github.com/lusazom-sketch" }
  ]
};
