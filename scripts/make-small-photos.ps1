# Makes the 720 px "list" copy (NAME.small.jpg) next to every demo photo NAME.jpg.
# Same idea as the app does when a cook uploads a photo (apps/mobile/src/lib/images.ts).
#   powershell -ExecutionPolicy Bypass -File scripts/make-small-photos.ps1
param([string]$Dir = (Join-Path $PSScriptRoot '..\supabase\seeds\demo-photos'), [int]$Width = 720, [long]$Quality = 75)
Add-Type -AssemblyName System.Drawing
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $Quality

Get-ChildItem $Dir -Recurse -Filter *.jpg | Where-Object { $_.Name -notlike '*.small.jpg' } | ForEach-Object {
  $src = [System.Drawing.Image]::FromFile($_.FullName)
  $h = [int][Math]::Round($src.Height * $Width / $src.Width)
  $dst = New-Object System.Drawing.Bitmap $Width, $h
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = 'HighQualityBicubic'
  $g.SmoothingMode = 'HighQuality'
  $g.PixelOffsetMode = 'HighQuality'
  $g.DrawImage($src, 0, 0, $Width, $h)
  $out = Join-Path $_.DirectoryName ($_.BaseName + '.small.jpg')
  $dst.Save($out, $codec, $params)
  $g.Dispose(); $dst.Dispose(); $src.Dispose()
  '{0,-80} {1,4} KB -> {2,4} KB' -f $_.FullName.Substring($_.FullName.IndexOf('demo-photos')), [int]($_.Length / 1KB), [int]((Get-Item $out).Length / 1KB)
}
