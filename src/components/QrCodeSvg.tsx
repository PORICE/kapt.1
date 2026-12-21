import { QRCodeSVG } from 'qrcode.react'

export function QrCodeSvg({
  value,
  size = 136,
  label = 'Stand QR code',
}: {
  value: string
  size?: number
  label?: string
}) {
  return (
    <div
      className="inline-flex items-center justify-center bg-white border border-border rounded-xl"
      role="img"
      aria-label={label}
    >
      <QRCodeSVG value={value} size={size} level="M" marginSize={4} title={label} />
    </div>
  )
}
