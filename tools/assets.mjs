import sharp from 'sharp'
for (let i = 0; i < 9; i++) {
  const col = i % 3,
    row = Math.floor(i / 3)
  const x = [0, 418, 834, 1254],
    y = [0, 405, 810, 1254]
  await sharp('tools/items.png')
    .extract({
      left: x[col],
      top: y[row],
      width: x[col + 1] - x[col],
      height: y[row + 1] - y[row],
    })
    .resize(340, 340, { fit: 'contain', background: '#00000000' })
    .webp({ quality: 95 })
    .toFile('public/assets/item' + i + '.webp')
}
