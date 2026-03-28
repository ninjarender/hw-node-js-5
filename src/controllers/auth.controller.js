import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import createHttpError from 'http-errors'
import prisma from '../../prisma/client.js'
import logger from '../logger.js'

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict',
}

function generateTokens(user) {
  const accessToken = jwt.sign(
    { id: user.id, username: user.username, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  )

  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: '7d' }
  )

  return { accessToken, refreshToken }
}

function formatUser(user) {
  return { id: user.id, username: user.username, name: user.name }
}

export async function register(req, res, next) {
  const { username, password, name } = req.body

  const existing = await prisma.user.findUnique({ where: { username } })
  if (existing) {
    return next(createHttpError(409, 'User with this username already exists'))
  }

  const hashedPassword = await bcrypt.hash(password, 10)

  const user = await prisma.user.create({
    data: { username, password: hashedPassword, name },
  })

  const { accessToken, refreshToken } = generateTokens(user)

  await prisma.refreshToken.create({ data: { token: refreshToken, userId: user.id } })

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS)

  logger.info({ userId: user.id, username: user.username }, 'New user registered')

  res.status(201).json({ user: formatUser(user), accessToken, refreshToken })
}

export async function login(req, res, next) {
  const { username, password } = req.body

  const user = await prisma.user.findUnique({ where: { username } })
  if (!user) {
    return next(createHttpError(401, 'Invalid credentials'))
  }

  const isValid = await bcrypt.compare(password, user.password)
  if (!isValid) {
    return next(createHttpError(401, 'Invalid credentials'))
  }

  const { accessToken, refreshToken } = generateTokens(user)

  await prisma.refreshToken.deleteMany({ where: { userId: user.id } })
  await prisma.refreshToken.create({ data: { token: refreshToken, userId: user.id } })

  res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS)

  logger.info({ userId: user.id, username: user.username }, 'User logged in')

  res.json({ user: formatUser(user), accessToken, refreshToken })
}

export async function refresh(req, res, next) {
  const token = req.cookies?.refreshToken || req.body?.refreshToken

  if (!token) {
    return next(createHttpError(401, 'Refresh token is required'))
  }

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
  } catch {
    return next(createHttpError(401, 'Invalid or expired token'))
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token } })
  if (!stored) {
    return next(createHttpError(401, 'Invalid or expired token'))
  }

  const user = await prisma.user.findUnique({ where: { id: payload.id } })
  if (!user) {
    return next(createHttpError(401, 'Invalid or expired token'))
  }

  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user)

  await prisma.refreshToken.delete({ where: { token } })
  await prisma.refreshToken.create({ data: { token: newRefreshToken, userId: user.id } })

  res.cookie('refreshToken', newRefreshToken, COOKIE_OPTIONS)

  res.json({ accessToken, refreshToken: newRefreshToken })
}

export async function logout(req, res) {
  const userId = req.user.id

  await prisma.refreshToken.deleteMany({ where: { userId } })

  res.clearCookie('refreshToken')

  res.json({ message: 'Logged out successfully' })
}

export async function getMe(req, res) {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, username: true, name: true, createdAt: true },
  })

  res.json(user)
}
