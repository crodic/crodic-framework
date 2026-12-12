import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { type ApiError, restApiErrorHandler } from '@/lib/rest-api-handler'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import AutoCompleteSelectControl from '@/components/forms/auto-complete-select-control'
import { useDataRoleFormOptions } from '@/pages/roles/queries'
import { type RoleSchema, SYSTEM_ROLE_NAME } from '@/pages/roles/schema'
import {
  apiAssignAdminRoles,
  apiDelegateAdminRoles,
  useDataAssignableRoleOptions,
} from '../queries'
import { type AdminSchema } from '../schema'

function RoleAccessForm({
  data,
  options,
  delegation,
  loading,
  failed,
}: {
  data: AdminSchema
  options: RoleSchema[]
  delegation: boolean
  loading: boolean
  failed: boolean
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const form = useForm<{ roleIds: string[] }>({
    defaultValues: {
      roleIds: delegation
        ? data.assignableRoles.map((r) => r.id)
        : data.roleIds,
    },
  })
  const mutation = useMutation({
    mutationFn: ({ roleIds }: { roleIds: string[] }) =>
      delegation
        ? apiDelegateAdminRoles(data.id, roleIds)
        : apiAssignAdminRoles(data.id, roleIds),
    onSuccess: (_response, values) => {
      form.reset(values)
      void queryClient.invalidateQueries({ queryKey: ['admins'] })
      void queryClient.invalidateQueries({ queryKey: ['admin', data.id] })
      void queryClient.invalidateQueries({
        queryKey: ['assignable-role-options'],
      })
      toast.success(t('adminUsers.authorization.saved'))
    },
    onError: (error: ApiError) => {
      form.setError('root', {
        message: t('adminUsers.authorization.saveFailed'),
      })
      restApiErrorHandler(error)
    },
  })
  const title = t(
    delegation
      ? 'adminUsers.authorization.delegationTitle'
      : 'adminUsers.authorization.membershipTitle'
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle className='text-balance'>{title}</CardTitle>
        <CardDescription className='text-pretty'>
          {t(
            delegation
              ? 'adminUsers.authorization.delegationDescription'
              : 'adminUsers.authorization.membershipDescription'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => {
              if (!delegation && !values.roleIds.length) {
                form.setError('roleIds', { message: t('validation.required') })
                return
              }
              mutation.mutate(values)
            })}
          >
            <FormField
              control={form.control}
              name='roleIds'
              render={({ field }) => (
                <FormItem>
                  <FormLabel
                    htmlFor={
                      delegation ? 'delegated-role-ids' : 'assigned-role-ids'
                    }
                  >
                    {title}
                  </FormLabel>
                  <FormControl>
                    <AutoCompleteSelectControl
                      {...field}
                      inputId={
                        delegation ? 'delegated-role-ids' : 'assigned-role-ids'
                      }
                      options={options.map((r) => ({ id: r.id, name: r.name }))}
                      isMulti
                      isClearable={false}
                      isLoading={loading}
                      isDisabled={loading || failed || mutation.isPending}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {failed && (
              <p role='alert' className='text-destructive text-sm'>
                {t('adminUsers.authorization.optionsFailed')}
              </p>
            )}
            {form.formState.errors.root && (
              <p role='alert' className='text-destructive text-sm'>
                {form.formState.errors.root.message}
              </p>
            )}
            <Button
              type='submit'
              disabled={
                loading ||
                failed ||
                mutation.isPending ||
                !form.formState.isDirty
              }
            >
              {t('buttons.save')}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  )
}

export function AdminRoleAccess({ data }: { data: AdminSchema }) {
  const canAssign = !!data.capabilities?.assignRoles
  const canDelegate = !!data.capabilities?.delegateRoles
  const assignedOptions = useDataAssignableRoleOptions(canAssign)
  const delegationOptions = useDataRoleFormOptions(canDelegate)
  return (
    <div className='space-y-6'>
      {canAssign && (
        <RoleAccessForm
          key={`membership:${data.id}:${data.roleIds.join(',')}`}
          data={data}
          options={assignedOptions.data ?? []}
          delegation={false}
          loading={assignedOptions.isLoading}
          failed={assignedOptions.isError}
        />
      )}
      {canDelegate && (
        <RoleAccessForm
          key={`delegation:${data.id}:${data.assignableRoles.map((r) => r.id).join(',')}`}
          data={data}
          options={(delegationOptions.data ?? []).filter(
            (r) =>
              r.name !== SYSTEM_ROLE_NAME &&
              !r.permissions.includes('manage:all')
          )}
          delegation
          loading={delegationOptions.isLoading}
          failed={delegationOptions.isError}
        />
      )}
    </div>
  )
}
