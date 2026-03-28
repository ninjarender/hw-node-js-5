import multer from 'multer'
import { v2 as cloudinary } from 'cloudinary'
import fs from 'fs/promises'

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`
    const ext = file.originalname.split('.').pop()
    cb(null, `${unique}.${ext}`)
  },
})

export const upload = multer({ storage })

export async function uploadToCloudinary(req, res, next) {
  if (!req.file) return next()

  try {
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'announcements',
    })

    req.imageUrl = result.secure_url

    await fs.unlink(req.file.path)

    next()
  } catch (err) {
    await fs.unlink(req.file.path).catch(() => {})
    next(err)
  }
}
