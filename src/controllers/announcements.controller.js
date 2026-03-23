import prisma from '../../prisma/client.js'
import { Prisma } from '../../generated/prisma/client.js'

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
  const announcement = await prisma.announcement.create({
    data: req.body,
  })

  res.status(201).json(announcement)
}

export async function updateAnnouncement(req, res) {
  const announcement = await prisma.announcement.update({
    where: { id: Number(req.params.id) },
    data: req.body,
  })

  res.json(announcement)
}

export async function deleteAnnouncement(req, res) {
  await prisma.announcement.delete({
    where: { id: Number(req.params.id) },
  })

  res.status(204).end()
}
