/**
 * Cloudinary direct browser upload utility.
 * Uses unsigned upload preset — no secret exposed.
 */

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'priyadharshana_unsigned'

export const uploadToCloudinary = async (file, onProgress) => {
  if (!CLOUD_NAME) throw new Error('VITE_CLOUDINARY_CLOUD_NAME is not set in .env')

  const url = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`
  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', UPLOAD_PRESET)
  formData.append('folder', 'priyadharshana/vehicles')

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)

    xhr.upload.onprogress = (e) => {
      if (onProgress && e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }

    xhr.onload = () => {
      if (xhr.status === 200) {
        const result = JSON.parse(xhr.responseText)
        resolve(result.secure_url)
      } else {
        reject(new Error('Upload failed'))
      }
    }

    xhr.onerror = () => reject(new Error('Upload network error'))
    xhr.send(formData)
  })
}

export const uploadMultipleImages = async (files, onEachProgress) => {
  const urls = []
  for (let i = 0; i < files.length; i++) {
    const url = await uploadToCloudinary(files[i], (p) => onEachProgress?.(i, p))
    urls.push(url)
  }
  return urls
}
