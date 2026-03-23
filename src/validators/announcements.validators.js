import { celebrate, Joi, Segments } from 'celebrate'

const announcementBodySchema = {
  title: Joi.string().min(5).max(100),
  description: Joi.string().min(10),
  price: Joi.number().greater(0),
  category: Joi.string().valid('sale', 'service', 'job', 'other'),
  contactInfo: Joi.string().min(5),
}

export const getAnnouncementsValidator = celebrate({
  [Segments.QUERY]: Joi.object({
    search: Joi.string().optional(),
    sort: Joi.string().valid('newest', 'oldest').optional(),
    page: Joi.number().greater(0).optional(),
  }),
})

export const getByIdValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().required(),
  }),
})

export const createAnnouncementValidator = celebrate({
  [Segments.BODY]: Joi.object({
    title: announcementBodySchema.title.required(),
    description: announcementBodySchema.description.required(),
    price: announcementBodySchema.price.required(),
    category: announcementBodySchema.category.required(),
    contactInfo: announcementBodySchema.contactInfo.required(),
  }),
})

export const updateAnnouncementValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().required(),
  }),
  [Segments.BODY]: Joi.object({
    title: announcementBodySchema.title.optional(),
    description: announcementBodySchema.description.optional(),
    price: announcementBodySchema.price.optional(),
    category: announcementBodySchema.category.optional(),
    contactInfo: announcementBodySchema.contactInfo.optional(),
  }).min(1),
})

export const deleteValidator = celebrate({
  [Segments.PARAMS]: Joi.object({
    id: Joi.number().required(),
  }),
})
