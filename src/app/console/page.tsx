'use client';

// /console 路由壳：
//   真实 UI 是 public/console/index.html（独立的、自包含的 React SPA 原型）。
//   Next.js 默认会把 public/ 下的 HTML 暴露为 /console/index.html 静态资源；
//   这一层壳的存在仅是为了让 /console 也能命中并跳过去，
//   保留原 /dashboard 路由完全不变。
//
//   设计选择：用 window.location.replace 而不是 next/navigation 的 redirect()，
//   是因为 redirect() 走的是 Next.js 渲染，会再次匹配 app router；而我们就是想跳到
//   纯静态 HTML，绕开 Next.js 的 RSC / layout 包裹。
import { useEffect } from 'react';

export default function ConsolePage(): null {
  useEffect(() => {
    // 保留 hash（用户可能直接 /console#/part1_sub3）
    const hash = window.location.hash || '';
    window.location.replace('/console/index.html' + hash);
  }, []);
  return null;
}
