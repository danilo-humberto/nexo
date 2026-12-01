import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import crypto from 'crypto';

import { msg } from '@lingui/core/macro';
import { addMilliseconds } from 'date-fns';
import ms from 'ms';
import { SendInviteLinkEmail, renderEmail } from 'twenty-emails';
import { AppPath, FileFolder } from 'twenty-shared/types';
import { getAppPath, isDefined } from 'twenty-shared/utils';
import {
  In,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  Raw,
  Repository,
  type QueryRunner,
} from 'typeorm';

import {
  AppTokenEntity,
  AppTokenType,
} from 'src/engine/core-modules/app-token/app-token.entity';
import { INVITATION_APP_TOKEN_TYPES } from 'src/engine/core-modules/workspace-invitation/constants/invitation-app-token-types';
import { INVITATION_SENDING_BY_SENDER_THROTTLE } from 'src/engine/core-modules/workspace-invitation/constants/invitation-sending-by-sender-throttle.constant';
import {
  AuthException,
  AuthExceptionCode,
} from 'src/engine/core-modules/auth/auth.exception';
import { WorkspaceDomainsService } from 'src/engine/core-modules/domain/workspace-domains/services/workspace-domains.service';
import { EmailService } from 'src/engine/core-modules/email/email.service';
import { EnterprisePlanService } from 'src/engine/core-modules/enterprise/services/enterprise-plan.service';
import { FileUrlService } from 'src/engine/core-modules/file/file-url/file-url.service';
import { GettingStartedStepActionKey } from 'src/engine/core-modules/getting-started/enums/getting-started-step-action-key.enum';
import { GettingStartedService } from 'src/engine/core-modules/getting-started/services/getting-started.service';
import { I18nService } from 'src/engine/core-modules/i18n/i18n.service';
import { OnboardingService } from 'src/engine/core-modules/onboarding/onboarding.service';
import { ThrottlerService } from 'src/engine/core-modules/throttler/throttler.service';
import { TwentyConfigService } from 'src/engine/core-modules/twenty-config/twenty-config.service';
import { UserWorkspaceEntity } from 'src/engine/core-modules/user-workspace/user-workspace.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { truncateFullName } from 'src/engine/core-modules/user/utils/truncate-full-name.util';
import { type SendInvitationsDTO } from 'src/engine/core-modules/workspace-invitation/dtos/send-invitations.dto';
import { buildInvitationSendingThrottleKey } from 'src/engine/core-modules/workspace-invitation/utils/build-invitation-sending-throttle-key.util';
import { castAppTokenToWorkspaceInvitationUtil } from 'src/engine/core-modules/workspace-invitation/utils/cast-app-token-to-workspace-invitation.util';
import { isSameWorkDomainInvitation } from 'src/engine/core-modules/workspace-invitation/utils/is-same-work-domain-invitation.util';
import {
  WorkspaceInvitationException,
  WorkspaceInvitationExceptionCode,
} from 'src/engine/core-modules/workspace-invitation/workspace-invitation.exception';
import { truncateWorkspaceDisplayName } from 'src/engine/core-modules/workspace/utils/truncate-workspace-display-name.util';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { RoleAssignmentWriteService } from 'src/engine/permissions/role-assignment/role-assignment-write.service';
import { WorkspaceMemberWorkspaceEntity } from 'src/modules/workspace-member/standard-objects/workspace-member.workspace-entity';
import { CustomException } from 'src/utils/custom-exception';

@Injectable()
export class WorkspaceInvitationService {
  constructor(
    @InjectRepository(AppTokenEntity)
    private readonly appTokenRepository: Repository<AppTokenEntity>,
    private readonly roleAssignmentWriteService: RoleAssignmentWriteService,
    private readonly twentyConfigService: TwentyConfigService,
    private readonly emailService: EmailService,
    private readonly onboardingService: OnboardingService,
    private readonly workspaceDomainsService: WorkspaceDomainsService,
    private readonly i18nService: I18nService,
    private readonly throttlerService: ThrottlerService,
    private readonly fileUrlService: FileUrlService,
    private readonly gettingStartedService: GettingStartedService,
    private readonly enterprisePlanService: EnterprisePlanService,
    private readonly supportSectorService: SupportSectorService,
  ) {}

  async validatePersonalInvitation({
    workspacePersonalInviteToken,
    email,
  }: {
    workspacePersonalInviteToken?: string;
    email: string;
  }) {
    try {
      if (!workspacePersonalInviteToken) {
        throw new Error('Invalid invitation token');
      }

      const appToken = await this.appTokenRepository.findOne({
        where: {
          value: workspacePersonalInviteToken,
          type: In(INVITATION_APP_TOKEN_TYPES),
          deletedAt: IsNull(),
          revokedAt: IsNull(),
        },
        relations: { workspace: true },
      });

      if (!appToken?.workspace) {
        throw new Error('Invalid invitation token');
      }

      if (
        !appToken.context?.email ||
        appToken.context.email.toLowerCase() !== email.toLowerCase()
      ) {
        throw new Error('Email does not match the invitation');
      }

      if (new Date(appToken.expiresAt) < new Date()) {
        throw new Error('Invitation expired');
      }

      if (isDefined(appToken.context.supportSectorId)) {
        await this.supportSectorService.assertActiveSector(
          appToken.workspace.id,
          appToken.context.supportSectorId,
        );
      }

      return { isValid: true, workspace: appToken.workspace };
    } catch (err) {
      throw new AuthException(
        err.message,
        AuthExceptionCode.FORBIDDEN_EXCEPTION,
      );
    }
  }

  async findInvitationsByEmail(email: string) {
    return await this.appTokenRepository
      .createQueryBuilder('appToken')
      .innerJoinAndSelect('appToken.workspace', 'workspace')
      .where('"appToken".type IN (:...types)', {
        types: INVITATION_APP_TOKEN_TYPES,
      })
      .andWhere('lower("appToken".context->>\'email\') = lower(:email)', {
        email,
      })
      .andWhere('appToken.deletedAt IS NULL')
      .andWhere('appToken.expiresAt > :now', {
        now: new Date(),
      })
      .getMany();
  }

  async getOneWorkspaceInvitation(
    workspaceId: string,
    email: string,
    repository = this.appTokenRepository,
  ) {
    return await repository.findOne({
      where: {
        workspaceId,
        type: In(INVITATION_APP_TOKEN_TYPES),
        deletedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
        context: Raw((alias) => `lower(${alias} ->> 'email') = lower(:email)`, {
          email,
        }),
      },
    });
  }

  async getAppTokenByInvitationToken(invitationToken: string) {
    const appToken = await this.appTokenRepository.findOne({
      where: {
        value: invitationToken,
        type: In(INVITATION_APP_TOKEN_TYPES),
      },
      relations: { workspace: true },
    });

    if (!appToken) {
      throw new WorkspaceInvitationException(
        'Invalid invitation token',
        WorkspaceInvitationExceptionCode.INVALID_INVITATION,
      );
    }

    return appToken;
  }

  async loadWorkspaceInvitations(workspace: WorkspaceEntity) {
    const appTokens = await this.appTokenRepository.find({
      where: {
        workspaceId: workspace.id,
        type: In(INVITATION_APP_TOKEN_TYPES),
        deletedAt: IsNull(),
      },
      select: {
        value: false,
      },
    });

    return appTokens.map(castAppTokenToWorkspaceInvitationUtil);
  }

  private async createWorkspaceInvitation(
    repository: Repository<AppTokenEntity>,
    email: string,
    workspace: WorkspaceEntity,
    roleId?: string,
    isOnboardingInvitation = false,
    supportSectorId?: string,
  ) {
    const maybeWorkspaceInvitation = await this.getOneWorkspaceInvitation(
      workspace.id,
      email,
      repository,
    );

    if (maybeWorkspaceInvitation) {
      throw new WorkspaceInvitationException(
        `${email} already invited`,
        WorkspaceInvitationExceptionCode.INVITATION_ALREADY_EXIST,
      );
    }

    const isUserAlreadyInWorkspace = await repository.manager
      .getRepository(UserWorkspaceEntity)
      .exists({
        where: {
          workspaceId: workspace.id,
          user: {
            email,
          },
        },
        relations: {
          user: true,
        },
      });

    if (isUserAlreadyInWorkspace) {
      throw new WorkspaceInvitationException(
        `${email} is already in the workspace`,
        WorkspaceInvitationExceptionCode.USER_ALREADY_EXIST,
      );
    }

    await repository.delete({
      workspaceId: workspace.id,
      type: In(INVITATION_APP_TOKEN_TYPES),
      expiresAt: LessThanOrEqual(new Date()),
      context: Raw((alias) => `lower(${alias} ->> 'email') = lower(:email)`, {
        email,
      }),
    });

    return this.generateInvitationToken(
      workspace.id,
      email,
      roleId,
      isOnboardingInvitation,
      supportSectorId,
      repository,
    );
  }

  async deleteWorkspaceInvitation(appTokenId: string, workspaceId: string) {
    const appToken = await this.appTokenRepository.findOne({
      where: {
        id: appTokenId,
        workspaceId,
        type: In(INVITATION_APP_TOKEN_TYPES),
      },
    });

    if (!appToken) {
      return 'error';
    }

    const result = await this.appTokenRepository.delete(appToken.id);

    return result.affected ? 'success' : 'error';
  }

  async invalidateWorkspaceInvitation(workspaceId: string, email: string) {
    const appToken = await this.getOneWorkspaceInvitation(workspaceId, email);

    if (!isDefined(appToken)) {
      return;
    }

    await this.appTokenRepository.delete(appToken.id);
  }

  async resendWorkspaceInvitation(
    appTokenId: string,
    workspace: WorkspaceEntity,
    sender: WorkspaceMemberWorkspaceEntity,
    userWorkspaceId?: string,
  ) {
    const appToken = await this.appTokenRepository.findOne({
      where: {
        id: appTokenId,
        workspaceId: workspace.id,
        type: In(INVITATION_APP_TOKEN_TYPES),
      },
    });

    if (!appToken || !appToken.context?.email) {
      throw new WorkspaceInvitationException(
        'Invalid appToken',
        WorkspaceInvitationExceptionCode.INVALID_INVITATION,
      );
    }

    if (isDefined(appToken.context.supportSectorId)) {
      await this.supportSectorService.assertCanManage(
        workspace.id,
        userWorkspaceId ?? '',
      );
    }

    return this.sendInvitations({
      emails: [appToken.context.email],
      workspace,
      sender,
      roleId: appToken.context.roleId,
      supportSectorId: appToken.context.supportSectorId,
      isOnboardingInviteRewardOverride:
        appToken.type === AppTokenType.OnboardingInvitationToken,
      appTokenIdToInvalidate: appToken.id,
    });
  }

  async sendInvitations({
    emails,
    workspace,
    sender,
    roleId,
    supportSectorId,
    isOnboardingInviteRewardOverride,
    appTokenIdToInvalidate,
  }: {
    emails: string[];
    workspace: WorkspaceEntity;
    sender: WorkspaceMemberWorkspaceEntity;
    roleId?: string;
    supportSectorId?: string;
    isOnboardingInviteRewardOverride?: boolean;
    appTokenIdToInvalidate?: string;
  }): Promise<SendInvitationsDTO> {
    if (!workspace?.inviteHash) {
      return {
        success: false,
        errors: ['Workspace invite hash not found'],
        result: [],
      };
    }

    if (isDefined(roleId)) {
      await this.roleAssignmentWriteService.assertRoleAssignableToUsersOrThrow({
        roleId,
        workspaceId: workspace.id,
      });
    }

    const isOnboardingInviteReward =
      this.twentyConfigService.get('IS_BILLING_ENABLED') &&
      (isOnboardingInviteRewardOverride ??
        (await this.onboardingService.isOnboardingInviteTeamPending({
          userId: sender.userId,
          workspaceId: workspace.id,
        })));

    await this.throttleInvitationSending(workspace.id, emails, sender);

    const invitationResults = await Promise.allSettled(
      emails.map(async (email) => {
        const appToken = await this.appTokenRepository.manager.transaction(
          async (manager) => {
            const repository = manager.getRepository(AppTokenEntity);

            await manager.query(
              'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
              [`workspace-invitation:${workspace.id}:${email.toLowerCase()}`],
            );

            if (isDefined(appTokenIdToInvalidate)) {
              const result = await repository.delete({
                id: appTokenIdToInvalidate,
                workspaceId: workspace.id,
                type: In(INVITATION_APP_TOKEN_TYPES),
              });

              if (!result.affected) {
                throw new WorkspaceInvitationException(
                  'Invalid invitation token',
                  WorkspaceInvitationExceptionCode.INVALID_INVITATION,
                );
              }
            }

            if (isDefined(supportSectorId)) {
              await this.supportSectorService.assertActiveSector(
                workspace.id,
                supportSectorId,
                manager,
              );
            }

            return this.createWorkspaceInvitation(
              repository,
              email,
              workspace,
              roleId,
              isOnboardingInviteReward,
              supportSectorId,
            );
          },
        );

        if (!appToken.context?.email) {
          throw new WorkspaceInvitationException(
            'Invalid email',
            WorkspaceInvitationExceptionCode.EMAIL_MISSING,
          );
        }

        return { appToken, email: appToken.context.email };
      }),
    );

    const senderName = truncateFullName(sender.name);
    const workspaceName = truncateWorkspaceDisplayName(workspace.displayName);

    for (const invitation of invitationResults) {
      if (invitation.status === 'fulfilled') {
        const link = this.workspaceDomainsService.buildWorkspaceURL({
          workspace,
          pathname: getAppPath(AppPath.Invite, {
            workspaceInviteHash: workspace?.inviteHash,
          }),
          searchParams: {
            inviteToken: invitation.value.appToken.value,
            email: invitation.value.email,
          },
        });

        if (!isDefined(sender.userEmail)) {
          throw new WorkspaceInvitationException(
            'Sender email is missing',
            WorkspaceInvitationExceptionCode.EMAIL_MISSING,
          );
        }

        const logo = isDefined(workspace.logoFileId)
          ? await this.fileUrlService.signFileByIdUrl({
              fileId: workspace.logoFileId,
              workspaceId: workspace.id,
              fileFolder: FileFolder.CorePicture,
            })
          : undefined;

        const emailData = {
          link: link.toString(),
          workspace: {
            name: workspaceName,
            logo,
          },
          sender: {
            email: sender.userEmail,
            firstName: senderName.firstName,
            lastName: senderName.lastName,
          },
          serverUrl: this.twentyConfigService.get('SERVER_URL'),
          locale: sender.locale,
        };

        const emailTemplate = SendInviteLinkEmail(emailData);
        const html = await renderEmail(emailTemplate);
        const text = await renderEmail(emailTemplate, {
          plainText: true,
        });

        const joinTeamMsg = msg`Join your team on Twenty`;
        const i18n = this.i18nService.getI18nInstance(sender.locale);
        const subject = i18n._(joinTeamMsg);

        await this.emailService.send({
          from: `${senderName.firstName} ${senderName.lastName} (via Twenty) <${this.twentyConfigService.get('EMAIL_FROM_ADDRESS')}>`,
          to: invitation.value.email,
          subject,
          text,
          html,
        });
      }
    }

    const hasSentInvitations = invitationResults.some(
      (invitationResult) => invitationResult.status === 'fulfilled',
    );

    await this.onboardingService.completeOnboardingInviteTeamStep({
      userId: sender.userId,
      workspaceId: workspace.id,
      hasSentInvitations,
    });

    if (hasSentInvitations && this.twentyConfigService.isBillingEnabled()) {
      await this.gettingStartedService.completeStep({
        userId: sender.userId,
        workspaceId: workspace.id,
        stepActionKey: GettingStartedStepActionKey.INVITE_TEAM,
      });
    }

    const i18n = this.i18nService.getI18nInstance(sender.locale);

    const result = invitationResults.reduce<{
      errors: string[];
      result: ReturnType<typeof castAppTokenToWorkspaceInvitationUtil>[];
    }>(
      (acc, invitation) => {
        if (invitation.status === 'rejected') {
          const reason = invitation.reason;

          if (reason instanceof CustomException && reason.userFriendlyMessage) {
            acc.errors.push(i18n._(reason.userFriendlyMessage));
          } else {
            acc.errors.push(reason?.message ?? 'Unknown error');
          }
        } else {
          acc.result.push(
            castAppTokenToWorkspaceInvitationUtil(invitation.value.appToken),
          );
        }

        return acc;
      },
      { errors: [], result: [] },
    );

    return {
      success: result.errors.length === 0,
      ...result,
    };
  }

  async generateInvitationToken(
    workspaceId: string,
    email: string,
    roleId?: string,
    isOnboardingInvitation = false,
    supportSectorId?: string,
    repository = this.appTokenRepository,
  ) {
    const expiresIn = this.twentyConfigService.get(
      'INVITATION_TOKEN_EXPIRES_IN',
    );

    if (!expiresIn) {
      throw new AuthException(
        'Expiration time for invitation token is not set',
        AuthExceptionCode.INTERNAL_SERVER_ERROR,
      );
    }

    const expiresAt = addMilliseconds(new Date().getTime(), ms(expiresIn));

    const invitationToken = repository.create({
      workspaceId,
      expiresAt,
      type: isOnboardingInvitation
        ? AppTokenType.OnboardingInvitationToken
        : AppTokenType.InvitationToken,
      value: crypto.randomBytes(32).toString('hex'),
      context: {
        email,
        ...(isDefined(roleId) ? { roleId } : {}),
        ...(isDefined(supportSectorId) ? { supportSectorId } : {}),
      },
    });

    return repository.save(invitationToken);
  }

  async consumeSectorInvitation(
    invitation: AppTokenEntity,
    workspaceId: string,
    email: string,
    queryRunner: QueryRunner,
  ) {
    const repository = queryRunner.manager.getRepository(AppTokenEntity);
    const token = await repository.findOne({
      where: {
        id: invitation.id,
        workspaceId,
        value: invitation.value,
        type: In(INVITATION_APP_TOKEN_TYPES),
        deletedAt: IsNull(),
        revokedAt: IsNull(),
      },
      lock: { mode: 'pessimistic_write' },
    });

    const context = token?.context;

    if (
      !token ||
      !context?.supportSectorId ||
      context.email?.toLowerCase() !== email.toLowerCase() ||
      token.expiresAt <= new Date()
    ) {
      throw new AuthException(
        'Invalid invitation token',
        AuthExceptionCode.FORBIDDEN_EXCEPTION,
        {
          userFriendlyMessage: msg`This invitation is no longer valid. Ask your workspace administrator for a new invitation.`,
        },
      );
    }

    await this.supportSectorService.assertActiveSector(
      workspaceId,
      context.supportSectorId,
      queryRunner.manager,
    );
    await repository.delete(token.id);

    return { supportSectorId: context.supportSectorId, roleId: context.roleId };
  }

  private async throttleInvitationSending(
    workspaceId: string,
    emails: string[],
    sender: WorkspaceMemberWorkspaceEntity,
  ) {
    try {
      await Promise.all(
        emails.map(async (email) => {
          await this.throttlerService.tokenBucketThrottleOrThrow(
            buildInvitationSendingThrottleKey(email),
            1,
            this.twentyConfigService.get(
              'INVITATION_SENDING_BY_EMAIL_THROTTLE_LIMIT',
            ),
            this.twentyConfigService.get(
              'INVITATION_SENDING_BY_EMAIL_THROTTLE_TTL_IN_MS',
            ),
          );
        }),
      );

      await this.throttleInvitationSendingBySender(emails, sender);

      await this.throttlerService.tokenBucketThrottleOrThrow(
        buildInvitationSendingThrottleKey(workspaceId),
        emails.length,
        this.twentyConfigService.get(
          'INVITATION_SENDING_BY_WORKSPACE_THROTTLE_LIMIT',
        ),
        this.twentyConfigService.get(
          'INVITATION_SENDING_BY_WORKSPACE_THROTTLE_TTL_IN_MS',
        ),
      );
    } catch {
      throw new WorkspaceInvitationException(
        'Workspace invitation sending rate limit exceeded.',
        WorkspaceInvitationExceptionCode.INVALID_INVITATION,
        {
          userFriendlyMessage: msg`Too many workspace invitations sent. Please try again later.`,
        },
      );
    }
  }

  private async throttleInvitationSendingBySender(
    emails: string[],
    sender: WorkspaceMemberWorkspaceEntity,
  ) {
    const isSelfHostedEnterprise =
      this.enterprisePlanService.isValid() &&
      !this.twentyConfigService.isBillingEnabled();

    if (isSelfHostedEnterprise) {
      return;
    }

    const senderEmail = sender.userEmail;

    const sameWorkDomainEmailsCount = isDefined(senderEmail)
      ? emails.filter((inviteeEmail) =>
          isSameWorkDomainInvitation({ senderEmail, inviteeEmail }),
        ).length
      : 0;

    await this.throttlerService.tokenBucketThrottleOrThrow(
      buildInvitationSendingThrottleKey(`${sender.userId}:same-work-domain`),
      sameWorkDomainEmailsCount,
      INVITATION_SENDING_BY_SENDER_THROTTLE.sameWorkDomainLimit,
      INVITATION_SENDING_BY_SENDER_THROTTLE.ttlInMs,
    );

    await this.throttlerService.tokenBucketThrottleOrThrow(
      buildInvitationSendingThrottleKey(sender.userId),
      emails.length - sameWorkDomainEmailsCount,
      INVITATION_SENDING_BY_SENDER_THROTTLE.limit,
      INVITATION_SENDING_BY_SENDER_THROTTLE.ttlInMs,
    );
  }
}
