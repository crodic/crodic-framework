import z from 'zod'

export const levelConfigItemSchema = z.object({
  level: z.number().int().min(1).max(50),
  minExp: z.number().int().min(0),
  title: z.string().trim().min(1).max(120),
  titleKey: z.string().nullable().optional(),
  frameId: z.string().nullable().optional(),
  frameCode: z.string().nullable().optional(),
})

export const levelConfigFormSchema = z.object({
  maxLevel: z.number().int().min(1).max(50),
  levels: z.array(levelConfigItemSchema).min(1),
})

export type LevelConfigFormValues = z.infer<typeof levelConfigFormSchema>

export const avatarFrameFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_]+$/i),
  name: z.string().trim().min(1).max(120),
  svgPreset: z.string(),
  svgCode: z.string(),
  imageUrl: z.string().trim(),
  isAnimated: z.boolean(),
  scaleRatio: z.number().min(1).max(2),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
})

export type AvatarFrameFormValues = z.infer<typeof avatarFrameFormSchema>

export const adjustLevelFormSchema = z
  .object({
    mode: z.enum(['addExp', 'setLevel']),
    addExp: z.number().int(),
    setLevel: z.number().int().min(1).max(50),
    reason: z.string().max(240).optional(),
  })
  .refine((data) => (data.mode === 'addExp' ? data.addExp !== 0 : true), {
    path: ['addExp'],
  })

export type AdjustLevelFormValues = z.infer<typeof adjustLevelFormSchema>

export const grantUserFrameFormSchema = z.object({
  frameCode: z.string().trim().min(1),
  source: z.enum(['event', 'admin', 'achievement']),
  note: z.string().max(240).optional(),
})

export type GrantUserFrameFormValues = z.infer<typeof grantUserFrameFormSchema>
