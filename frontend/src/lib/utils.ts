import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString('zh-CN')
}

export function getFaviconUrl(url: string) {
  try {
    const domain = new URL(url).hostname
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
  } catch {
    return '/favicon.ico'
  }
}

// 本机在各网络（局域网 / ZeroTier）中的 IP，子系统 URL 指向这些地址时
// 需替换为用户当前访问首页所用的主机名，保证从任一入口打开链接都可达
const HOME_HOST_IPS = [
  '192.168.2.200',
  '192.168.196.200',
  '192.168.192.200',
  '10.147.17.200',
]

export function resolveServiceUrl(url: string) {
  try {
    const parsed = new URL(url)
    if (HOME_HOST_IPS.includes(parsed.hostname)) {
      parsed.hostname = window.location.hostname
    }
    return parsed.toString()
  } catch {
    return url
  }
}

export function isValidUrl(url: string) {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}
