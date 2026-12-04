import { memo } from 'react'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

// 24 hourly closes drawn as a line with a soft fill. Pure SVG, no re-render cost while swiping.
export const Sparkline = memo(function Sparkline({
  data,
  width,
  height,
  color,
}: {
  data: number[]
  width: number
  height: number
  color: string
}) {
  if (data.length < 2) return null
  const lo = Math.min(...data)
  const hi = Math.max(...data)
  const span = hi - lo || hi || 1
  const pad = 4
  const pts = data.map((v, i) => [
    (i / (data.length - 1)) * width,
    pad + (1 - (v - lo) / span) * (height - pad * 2),
  ])
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${width},${height} L0,${height} Z`
  const id = `g${color.replace('#', '')}`
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.28} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Path d={area} fill={`url(#${id})`} />
      <Path d={line} stroke={color} strokeWidth={2.25} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    </Svg>
  )
})
