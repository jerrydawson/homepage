import React, { useEffect, useMemo, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { Button } from './ui/button'

interface IconMeta {
	slug: string
	title: string
	hex?: string
}

interface IconPickerProps {
	open: boolean
	onClose: () => void
	onSelect: (iconUrl: string) => void
}

// simple-icons 官方 CDN: https://cdn.simpleicons.org/{slug}/{color}
const buildIconUrl = (slug: string, hex?: string) => {
	return `https://cdn.simpleicons.org/${slug}${hex ? `/${hex}` : ''}`
}

const METADATA_URL = 'https://cdn.jsdelivr.net/npm/simple-icons@latest/_data/simple-icons.json'

export const IconPicker: React.FC<IconPickerProps> = ({ open, onClose, onSelect }) => {
	const [query, setQuery] = useState('')
	const [allIcons, setAllIcons] = useState<IconMeta[]>([])
	const [loading, setLoading] = useState(false)
	const [error, setError] = useState('')

	useEffect(() => {
		if (!open || allIcons.length > 0) return
		setLoading(true)
		fetch(METADATA_URL)
			.then(async (res) => {
				if (!res.ok) throw new Error('failed to load icons meta')
				const data = await res.json()
				const list = (data?.icons || []) as Array<{ slug: string; title: string; hex?: string }>
				setAllIcons(list)
			})
			.catch(() => setError('图标元数据加载失败'))
			.finally(() => setLoading(false))
	}, [open, allIcons.length])

	const icons: IconMeta[] = useMemo(() => {
		if (!query.trim()) return allIcons
		const q = query.trim().toLowerCase()
		return allIcons.filter(
			(i) => i.title.toLowerCase().includes(q) || i.slug.toLowerCase().includes(q)
		)
	}, [query, allIcons])

	const handleSelect = (icon: IconMeta) => {
		onSelect(buildIconUrl(icon.slug, icon.hex))
		onClose()
	}

	return (
		<Dialog open={open} onOpenChange={onClose}>
			<DialogContent className="max-w-3xl">
				<DialogHeader>
					<DialogTitle>选择图标</DialogTitle>
				</DialogHeader>
				<div className="space-y-4">
					<Input
						placeholder="搜索应用名称或标识 (如: github, slack, nextcloud)"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
					{loading && <div className="text-sm text-muted-foreground">加载中...</div>}
					{error && <div className="text-sm text-red-500">{error}</div>}
					<div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-4 max-h-[60vh] overflow-auto">
						{icons.slice(0, 400).map((icon) => (
							<Button
								key={icon.slug}
								variant="ghost"
								className="flex flex-col items-center justify-center p-2 h-auto"
								onClick={() => handleSelect(icon)}
							>
								<img
									src={buildIconUrl(icon.slug, icon.hex)}
									alt={icon.title}
									className="w-8 h-8 mb-2"
									onError={(e) => {
										(e.target as HTMLImageElement).style.opacity = '0.3'
									}}
								/>
								<span className="text-xs truncate w-full">{icon.title}</span>
							</Button>
						))}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	)
}

export default IconPicker
