$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$repo=Split-Path $PSScriptRoot -Parent
function Export-Art([string]$inputPath,[string]$outputPath,[int]$width,[int]$height,[bool]$opaque){
 $source=[System.Drawing.Image]::FromFile((Join-Path $repo $inputPath))
 $bitmap=New-Object System.Drawing.Bitmap($width,$height,([System.Drawing.Imaging.PixelFormat]::Format32bppArgb))
 $g=[System.Drawing.Graphics]::FromImage($bitmap)
 try{
  $g.Clear($(if($opaque){[System.Drawing.Color]::Black}else{[System.Drawing.Color]::Transparent}))
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $ratio=[Math]::Min($width/$source.Width,$height/$source.Height)
  $w=[int]($source.Width*$ratio);$h=[int]($source.Height*$ratio)
  $g.DrawImage($source,(New-Object System.Drawing.Rectangle([int](($width-$w)/2),[int](($height-$h)/2),$w,$h)))
  $dest=Join-Path $repo $outputPath
  New-Item -ItemType Directory -Force (Split-Path $dest -Parent)|Out-Null
  $bitmap.Save($dest,[System.Drawing.Imaging.ImageFormat]::Png)
 }finally{$g.Dispose();$bitmap.Dispose();$source.Dispose()}
}
# Mechanical size exports only; preserve both generated originals and alpha.
Export-Art 'assets/ui/decentra-fighter-ii-thumbnail-v1/decentra-fighter-ii-the-big-boss-fight.png' 'scene/assets/Images/decentra-fighter-ii-thumbnail-v1.png' 944 531 $true
Copy-Item -LiteralPath (Join-Path $repo 'assets/ui/decentra-fighter-ii-thumbnail-dcl-v1/decentra-fighter-ii-dcl-228x160.png') -Destination (Join-Path $repo 'scene/assets/Images/decentra-fighter-ii-dcl-228x160.png')
Export-Art 'assets/ui/decentra-fighter-ii-thumbnail-dcl-v2/source.png' 'scene/assets/Images/decentra-fighter-ii-dcl-safe-228x160.png' 228 160 $true
Export-Art 'assets/ui/arcade-brand-v1/down-arrow-source.png' 'scene/assets/art/arcade-brand-v1/down-arrow.png' 256 256 $false
Export-Art 'assets/ui/arcade-brand-v1/press-spacebar-source.png' 'scene/assets/art/arcade-brand-v1/press-spacebar.png' 1024 320 $false
Export-Art 'assets/ui/decentra-fighter-ii-thumbnail-v1/decentra-fighter-ii-the-big-boss-fight.png' 'review/arcade-brand-v1/submission/cover.png' 630 500 $true
