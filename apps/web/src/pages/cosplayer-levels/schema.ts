import z from 'zod'

export const levelConfigItemSchema = z.object({
  level: z.number().int().min(1).max(50),
  minExp: z.number().int().min(0),
  title: z.string().trim().min(1).max(120),
  titleKey: z.string().nullable().optional(),
  frameId: z.string().nullable().optional(),
})

export const levelConfigFormSchema = z.object({
  maxLevel: z.number().int().min(1).max(50),
  levels: z.array(levelConfigItemSchema).min(1),
})

export type LevelConfigFormValues = z.infer<typeof levelConfigFormSchema>

export const avatarFrameFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  imageUrl: z.string().trim().min(1),
  scaleRatio: z.number().min(1).max(2.5),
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
  frameId: z.string().trim().min(1),
  source: z.enum(['event', 'admin', 'achievement']),
  note: z.string().max(240).optional(),
})

export type GrantUserFrameFormValues = z.infer<typeof grantUserFrameFormSchema>
