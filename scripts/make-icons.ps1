# 从 assets/bird-source.png（手绘幺鸡线稿，透明底黑线）生成 PWA 图标
# 构图：麻将绿满底 + 象牙牌面 + 黑线幺鸡（平滑缩放，无像素感）
Add-Type -AssemblyName System.Drawing

$src = [System.Drawing.Bitmap]::new('D:\ma_app\assets\bird-source.png')

# 计算线稿的不透明包围盒
$minX = $src.Width; $minY = $src.Height; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $src.Height; $y++) {
  for ($x = 0; $x -lt $src.Width; $x++) {
    if ($src.GetPixel($x, $y).A -gt 10) {
      if ($x -lt $minX) { $minX = $x }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}
Write-Host "bird bbox: $minX,$minY - $maxX,$maxY"

function New-Icon([int]$size, [string]$path) {
  $bmp = [System.Drawing.Bitmap]::new($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear([System.Drawing.Color]::FromArgb(255, 14, 122, 69))

  # 象牙牌面（圆角矩形）
  $tileW = [int]($size * 0.46); $tileH = [int]($size * 0.62)
  $tx = [int](($size - $tileW) / 2); $ty = [int](($size - $tileH) / 2)
  $r = [int]($tileW * 0.14)
  $p = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $p.AddArc($tx, $ty, 2 * $r, 2 * $r, 180, 90)
  $p.AddArc($tx + $tileW - 2 * $r, $ty, 2 * $r, 2 * $r, 270, 90)
  $p.AddArc($tx + $tileW - 2 * $r, $ty + $tileH - 2 * $r, 2 * $r, 2 * $r, 0, 90)
  $p.AddArc($tx, $ty + $tileH - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $p.CloseFigure()
  $g.FillPath([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 247, 243, 232)), $p)

  # 幺鸡线稿：等比缩放放入牌面
  $bw = $maxX - $minX + 1; $bh = $maxY - $minY + 1
  $scale = [Math]::Min(($tileW * 0.78) / $bw, ($tileH * 0.72) / $bh)
  $dw = [int]($bw * $scale); $dh = [int]($bh * $scale)
  $dx = [int]($tx + ($tileW - $dw) / 2)
  $dy = [int]($ty + ($tileH - $dh) / 2)
  $g.DrawImage($src,
    [System.Drawing.Rectangle]::new($dx, $dy, $dw, $dh),
    [System.Drawing.Rectangle]::new($minX, $minY, $bw, $bh),
    [System.Drawing.GraphicsUnit]::Pixel)

  $g.Dispose()
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Write-Host "generated $path"
}

New-Icon 512 'D:\ma_app\pwa-512.png'
New-Icon 192 'D:\ma_app\pwa-192.png'
New-Icon 180 'D:\ma_app\apple-touch-icon.png'
