import createHttpError from 'http-errors'
import prisma from '../../prisma/client.js'
import { Prisma } from '../../generated/prisma/client.js'
import logger from '../logger.js'

const PER_PAGE = 10

function escapeLikePattern(str) {
  return str
    .replace(/!/g, '!!')
    .replace(/%/g, '!%')
    .replace(/_/g, '!_')
}

export async function getAnnouncements(req, res) {
  const { search, sort, page } = req.query
  const currentPage = Number(page) || 1
  const skip = (currentPage - 1) * PER_PAGE

  let data, total

  if (search) {
    const pattern = `%${escapeLikePattern(search)}%`
    const orderClause =
      sort === 'oldest'
        ? Prisma.sql`"createdAt" ASC`
        : Prisma.sql`"createdAt" DESC`

    const [rows, [{ count }]] = await Promise.all([
      prisma.$queryRaw`
        SELECT * FROM "Announcement"
        WHERE title LIKE ${pattern} ESCAPE '!'
        ORDER BY ${orderClause}
        LIMIT ${PER_PAGE} OFFSET ${skip}
      `,
      prisma.$queryRaw`
        SELECT COUNT(*) as count FROM "Announcement"
        WHERE title LIKE ${pattern} ESCAPE '!'
      `,
    ])

    data = rows
    total = Number(count)
  } else {
    const orderBy = { createdAt: sort === 'oldest' ? 'asc' : 'desc' }

    ;[data, total] = await Promise.all([
      prisma.announcement.findMany({ where: {}, orderBy, skip, take: PER_PAGE }),
      prisma.announcement.count(),
    ])
  }

  res.json({
    data,
    pagination: {
      total,
      page: currentPage,
      totalPages: Math.ceil(total / PER_PAGE),
      perPage: PER_PAGE,
    },
  })
}

export async function getAnnouncementById(req, res) {
  const announcement = await prisma.announcement.findUniqueOrThrow({
    where: { id: Number(req.params.id) },
  })

  res.json(announcement)
}

export async function createAnnouncement(req, res) {
  const data = { ...req.body, userId: req.user.id }

  if (req.imageUrl) {
    data.imageUrl = req.imageUrl
    logger.info({ userId: req.user.id, imageUrl: req.imageUrl }, 'Photo uploaded for announcement')
  }

  const announcement = await prisma.announcement.create({ data })

  logger.info({ announcementId: announcement.id, userId: req.user.id }, 'Announcement created')

  res.status(201).json(announcement)
}

export async function updateAnnouncement(req, res, next) {
  const announcement = await prisma.announcement.findUnique({
    where: { id: Number(req.params.id) },
  })

  if (!announcement) {
    return next(createHttpError(404, 'Announcement not found'))
  }

  if (announcement.userId !== req.user.id) {
    return next(createHttpError(403, 'Access denied'))
  }

  const updateData = { ...req.body }

  if (req.imageUrl) {
    updateData.imageUrl = req.imageUrl
    logger.info({ announcementId: announcement.id, imageUrl: req.imageUrl }, 'Photo uploaded for announcement update')
  }

  const updated = await prisma.announcement.update({
    where: { id: announcement.id },
    data: updateData,
  })

  res.json(updated)
}

export async function deleteAnnouncement(req, res, next) {
  const announcement = await prisma.announcement.findUnique({
    where: { id: Number(req.params.id) },
  })

  if (!announcement) {
    return next(createHttpError(404, 'Announcement not found'))
  }

  if (announcement.userId !== req.user.id) {
    return next(createHttpError(403, 'Access denied'))
  }

  await prisma.announcement.delete({ where: { id: announcement.id } })

  res.status(204).end()
}
