# Google Play copies of the store screenshots: Play allows at most 2:1 (the iPhone shots are 2.17:1),
# so each one is shrunk onto a 1080x2160 plum background.
#   powershell -ExecutionPolicy Bypass -File scripts/make-play-screenshots.ps1
param([string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path)
Add-Type -AssemblyName System.Drawing
$raw = Join-Path $Root 'docs\store\images\raw'
$out = Join-Path $Root 'docs\store\images\google-play'
New-Item -ItemType Directory -Force $out | Out-Null
$plum = [System.Drawing.ColorTranslator]::FromHtml('#762157')
Get-ChildItem $raw -Filter *.png | ForEach-Object {
  $src = [System.Drawing.Image]::FromFile($_.FullName)
  # (PowerShell names ignore case, so canvas and shot sizes need different names.)
  $canvasW = 1080; $canvasH = 2160; $pad = 40
  $shotH = $canvasH - 2 * $pad; $shotW = [int]($src.Width * $shotH / $src.Height)
  $bmp = New-Object System.Drawing.Bitmap $canvasW, $canvasH
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.Clear($plum)
  $g.DrawImage($src, [int](($canvasW - $shotW) / 2), $pad, $shotW, $shotH)
  $g.Dispose(); $src.Dispose()
  $bmp.Save((Join-Path $out $_.Name), [System.Drawing.Imaging.ImageFormat]::Png); $bmp.Dispose()
  "wrote $($_.Name)"
}
