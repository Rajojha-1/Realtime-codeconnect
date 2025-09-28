import React, { useEffect, useRef } from 'react'


export default function Cursor({ x = -1000, y = -1000, color = '#f00', name = '' }) {
const ref = useRef(null)


useEffect(() => {
const el = ref.current
if (!el) return
// simple smoothing using CSS transform and transition
el.style.transform = `translate(${x}px, ${y}px)`
}, [x, y])


return (
<div className="remote-cursor" ref={ref} style={{ borderColor: color }}>
<div className="cursor-dot" style={{ background: color }} />
<div className="cursor-label">{name}</div>
</div>
)
}