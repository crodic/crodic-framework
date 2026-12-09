import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';
import { DataSource, In, ObjectLiteral } from 'typeorm';
import { AppActions } from '../../utils/permissions.constant';
import { AuthorizationContext } from './authorization.type';
import { EntityPolicy } from './entity.policy';

export interface PolicyRecordSelector {
  /** Route parameter containing the record identifier. */
  param?: string;
  /** Body property containing all identifiers for a bulk operation. */
  bodyIds?: string;
  field?: string;
  withDeleted?: boolean;
  relations?: string[];
}

export interface EntityPolicyHandler {
  handle(
    context: AuthorizationContext,
    request: Request,
    dataSource?: DataSource,
  ): boolean | Promise<boolean>;
}

/** Explicit selectors avoid guessing whether an :id belongs to a resource or a relation. */
export function checkPolicy(
  Policy: new () => EntityPolicy,
  action: AppActions,
  selector?: PolicyRecordSelector,
): EntityPolicyHandler {
  const policy = new Policy();
  return {
    handle(context, request, dataSource) {
      // Reject missing permissions before looking up records.
      try {
        policy.authorizeAction(context, action);
        if (!selector) {
          policy.authorize(context, action);
          return true;
        }
      } catch (error) {
        if (error instanceof ForbiddenException) return false;
        throw error;
      }
      return authorizeRecords(
        policy,
        context,
        action,
        selector,
        request,
        dataSource,
      ).catch((error) => {
        if (error instanceof ForbiddenException) return false;
        throw error;
      });
    },
  };
}

async function authorizeRecords(
  policy: EntityPolicy,
  context: AuthorizationContext,
  action: AppActions,
  selector: PolicyRecordSelector,
  request: Request,
  dataSource?: DataSource,
): Promise<boolean> {
  if (!dataSource)
    throw new InternalServerErrorException(
      'Record policies require a data source',
    );
  if (Boolean(selector.param) === Boolean(selector.bodyIds)) {
    throw new InternalServerErrorException(
      'Specify exactly one policy record selector',
    );
  }
  const raw: unknown = selector.param
    ? request.params[selector.param]
    : request.body?.[selector.bodyIds!];
  const identifiers = selector.param ? [raw] : raw;
  if (
    !Array.isArray(identifiers) ||
    identifiers.some((id) => typeof id !== 'string' || !id.trim())
  ) {
    throw new BadRequestException(
      'Resource identifiers must be non-empty strings',
    );
  }
  const ids = [...new Set(identifiers as string[])];
  if (!ids.length) return true;
  const repository = dataSource.getRepository<ObjectLiteral>(policy.entity);
  const records = await repository.find({
    where: { [selector.field ?? 'id']: In(ids) },
    withDeleted: selector.withDeleted ?? false,
    loadEagerRelations: false,
    ...(selector.relations ? { relations: selector.relations } : {}),
  });
  if (records.length !== ids.length)
    throw new NotFoundException('Resource not found');
  for (const record of records) {
    policy.authorize(
      context,
      action,
      record as Parameters<EntityPolicy['authorize']>[2],
    );
  }
  return true;
}
