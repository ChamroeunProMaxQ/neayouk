import { type Permissions, Actions } from 'nest-casl';
import { type InferSubjects } from '@casl/ability';
import { ResourceEnum } from '@repo/contracts';
import { Class } from './entity/class.entity.js';
import { Program } from './entity/program.entity.js';
import type { AppAuthorizableUser } from '../common/config/casl.config.js';
import { registerCaslPermissions } from '../common/config/casl.helper.js';

export type Subjects = InferSubjects<
  typeof Class | typeof Program
>;

export const permissions: Permissions<
  string,
  Subjects,
  Actions,
  AppAuthorizableUser
> = {
  ADMIN({ can }) {
    can(Actions.manage, Class);
    can(Actions.manage, Program);
  },

  CMS({ user, can }) {
    const perms = user?.permissions;
    registerCaslPermissions(can, perms, Class, ResourceEnum.CLASS);
    registerCaslPermissions(can, perms, Program, ResourceEnum.PROGRAM);
  },

  PORTAL_USER({ can }) {
    can(Actions.read, Class);
    can(Actions.read, Program);
  },

  CUSTOMER({ extend }) {
    extend('PORTAL_USER');
  },
};

