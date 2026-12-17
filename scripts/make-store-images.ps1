# Google Play feature graphic (1024x500) + store icon (512x512) for Taomly.
#   powershell -ExecutionPolicy Bypass -File scripts/make-store-images.ps1
# Photo: only CC0 (no attribution needed) - the tandoor somsa from Wikimedia Commons (see demo-photos/CREDITS.md).
param([string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path)
Add-Type -AssemblyName System.Drawing

$out = Join-Path $Root 'docs\store\images'
New-Item -ItemType Directory -Force $out | Out-Null
$fonts = New-Object System.Drawing.Text.PrivateFontCollection
$fonts.AddFontFile((Join-Path $Root 'node_modules\@expo-google-fonts\onest\700Bold\Onest_700Bold.ttf'))
$fonts.AddFontFile((Join-Path $Root 'node_modules\@expo-google-fonts\onest\400Regular\Onest_400Regular.ttf'))
$fonts.AddFontFile((Join-Path $Root 'node_modules\@expo-google-fonts\playfair-display\400Regular_Italic\PlayfairDisplay_400Regular_Italic.ttf'))
$onest = $fonts.Families | Where-Object { $_.Name -like 'Onest*' } | Select-Object -First 1
$serif = $fonts.Families | Where-Object { $_.Name -like 'Playfair*' } | Select-Object -First 1

$plum = [System.Drawing.ColorTranslator]::FromHtml('#762157')
$pink = [System.Drawing.ColorTranslator]::FromHtml('#D983B6')
$blush = [System.Drawing.ColorTranslator]::FromHtml('#F1D7E8')

function Text($g, [string]$s, $family, [System.Drawing.FontStyle]$style, [float]$size, $color, [float]$x, [float]$y) {
  $font = New-Object System.Drawing.Font $family, $size, $style, ([System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush $color
  $g.DrawString($s, $font, $brush, $x, $y)
  $font.Dispose(); $brush.Dispose()
}

# ---------- feature graphic 1024x500 ----------
$w = 1024; $h = 500
$bmp = New-Object System.Drawing.Bitmap $w, $h
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'; $g.InterpolationMode = 'HighQualityBicubic'
$g.Clear($plum)

# rings behind the photo
$cx = 790; $cy = 250
foreach ($r in 170, 215, 260, 305) {
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(90, $pink)), 3
  $g.DrawEllipse($pen, [float]($cx - $r), [float]($cy - $r), [float](2 * $r), [float](2 * $r)); $pen.Dispose()
}
# round photo
$photo = [System.Drawing.Image]::FromFile((Join-Path $Root 'supabase\seeds\demo-photos\dish-photos\00000000-0000-4000-8000-000000000201\10000000-0000-4000-8000-000000000003\1.jpg'))
$d = 290
$clip = New-Object System.Drawing.Drawing2D.GraphicsPath
$clip.AddEllipse([float]($cx - $d / 2), [float]($cy - $d / 2), [float]$d, [float]$d)
$g.SetClip($clip)
$side = [Math]::Min($photo.Width, $photo.Height)
$src = New-Object System.Drawing.RectangleF ([float](($photo.Width - $side) / 2)), ([float](($photo.Height - $side) / 2)), ([float]$side), ([float]$side)
$dest = New-Object System.Drawing.RectangleF ([float]($cx - $d / 2)), ([float]($cy - $d / 2)), ([float]$d), ([float]$d)
$g.DrawImage($photo, $dest, $src, [System.Drawing.GraphicsUnit]::Pixel)
$g.ResetClip()
$ring = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 8
$g.DrawEllipse($ring, [float]($cx - $d / 2), [float]($cy - $d / 2), [float]$d, [float]$d); $ring.Dispose()
$photo.Dispose()

# logo mark + words
$white = [System.Drawing.Color]::White
$markBrush = New-Object System.Drawing.SolidBrush $white
$g.FillEllipse($markBrush, 64, 70, 76, 76); $markBrush.Dispose()
Text $g 'T' $serif ([System.Drawing.FontStyle]::Italic) 58 $plum 82 72
Text $g 'Taomly' $onest ([System.Drawing.FontStyle]::Bold) 64 $white 156 72
Text $g 'Mahalladan' $onest ([System.Drawing.FontStyle]::Bold) 46 $white 60 200
Text $g 'uy taomlari' $serif ([System.Drawing.FontStyle]::Italic) 84 $pink 54 250
$dot = [char]0x00B7   # written as a code: Windows PowerShell may read this file with the wrong encoding
Text $g "Osh $dot Manti $dot Somsa $dot Shirinliklar" $onest ([System.Drawing.FontStyle]::Regular) 26 $blush 64 380

$g.Dispose()
$bmp.Save((Join-Path $out 'feature-graphic-1024x500.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
'wrote feature-graphic-1024x500.png'

# ---------- store icon 512x512 (from the app icon) ----------
$icon = [System.Drawing.Image]::FromFile((Join-Path $Root 'apps\mobile\assets\icon.png'))
$small = New-Object System.Drawing.Bitmap 512, 512
$g = [System.Drawing.Graphics]::FromImage($small)
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($icon, 0, 0, 512, 512)
$g.Dispose(); $icon.Dispose()
$small.Save((Join-Path $out 'icon-512.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$small.Dispose()
'wrote icon-512.png'
