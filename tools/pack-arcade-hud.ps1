$ErrorActionPreference = 'Stop'
# Mechanical game-texture export only. Preserve the original generated artwork.
Add-Type -AssemblyName System.Drawing
$repo = Split-Path $PSScriptRoot -Parent
$source = [System.Drawing.Image]::FromFile((Join-Path $repo 'assets/ui/arcade-hud-v1/announcements-source.png'))
$bitmap = New-Object System.Drawing.Bitmap(1024, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb))
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
try {
  $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.DrawImage($source, (New-Object System.Drawing.Rectangle(0, 0, 1024, 1024)))
  $out = Join-Path $repo 'public/art/arcade-hud-v1'
  New-Item -ItemType Directory -Force $out | Out-Null
  $bitmap.Save((Join-Path $out 'announcements.png'), [System.Drawing.Imaging.ImageFormat]::Png)
  $native = Join-Path $repo 'scene/assets/art/arcade-hud-v1'
  New-Item -ItemType Directory -Force $native | Out-Null
  Copy-Item -LiteralPath (Join-Path $out 'announcements.png') -Destination $native
} finally {
  $graphics.Dispose()
  $bitmap.Dispose()
  $source.Dispose()
}
