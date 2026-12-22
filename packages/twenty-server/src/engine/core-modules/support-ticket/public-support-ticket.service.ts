import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';

import { validateSupportTicketFormSubmission } from 'twenty-shared/support-ticket-form';
import { DataSource, type EntityManager, Not, IsNull } from 'typeorm';
import { z } from 'zod';

import { SupportSectorEntity } from 'src/engine/core-modules/support-sector/support-sector.entity';
import { SupportSectorService } from 'src/engine/core-modules/support-sector/support-sector.service';
import { lockSupportCenterWorkspace } from 'src/engine/core-modules/support-ticket/lock-support-center-workspace.util';
import { recordSupportTicketEvent } from 'src/engine/core-modules/support-ticket/record-support-ticket-event.util';
import {
  SupportTicketAttachmentService,
  type SupportTicketUpload,
} from 'src/engine/core-modules/support-ticket/support-ticket-attachment.service';
import { SupportTicketEventEntity } from 'src/engine/core-modules/support-ticket/support-ticket-event.entity';
import { SupportTicketEntity } from 'src/engine/core-modules/support-ticket/support-ticket.entity';
import {
  SupportTicketEventKind,
  SupportTicketStatus,
  SupportTicketTransition,
} from 'src/engine/core-modules/support-ticket/support-ticket.enums';
import { SupportTicketTrackingTokenService } from 'src/engine/core-modules/support-ticket/support-ticket-tracking-token.service';
import {
  assertSupportTicketIsMutable,
  getNextSupportTicketStatus,
} from 'src/engine/core-modules/support-ticket/support-ticket-workflow';

const cleanText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((text) => !text.includes(String.fromCharCode(0)));

const externalInput = z.object({
  sectorId: z.uuid(),
  submissionId: z.uuidv4(),
  name: cleanText(160).refine((name) => !/[\r\n]/.test(name)),
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email())
    .transform((email) => email.toLowerCase()),
  subject: cleanText(160),
  description: cleanText(20000),
  formVersion: z.number().int().nonnegative(),
  answers: z.unknown(),
});

type PublicTicketAccess = {
  workspaceId: string;
  ticketId: string;
  token: string;
};

const publicForm = ({ id, formVersion, formFields }: SupportSectorEntity) => ({
  sectorId: id,
  version: formVersion,
  fields: formFields,
});

@Injectable()
export class PublicSupportTicketService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly sectors: SupportSectorService,
    private readonly attachments: SupportTicketAttachmentService,
    private readonly trackingTokens: SupportTicketTrackingTokenService,
  ) {}

  async destinations(workspaceId: string) {
    await this.sectors.assertEnabled(workspaceId);

    return this.dataSource.manager.find(SupportSectorEntity, {
      where: { workspaceId, isActive: true, acceptsExternalRequests: true },
      select: { id: true, name: true },
      order: { name: 'ASC', id: 'ASC' },
    });
  }

  async form(workspaceId: string, sectorId: string) {
    await this.sectors.assertEnabled(workspaceId);

    return publicForm(
      await this.loadDestination(
        this.dataSource.manager,
        workspaceId,
        sectorId,
      ),
    );
  }

  async open(
    workspaceId: string,
    rawInput: unknown,
    rawUploads: SupportTicketUpload[],
  ) {
    await this.sectors.assertEnabled(workspaceId);

    const parsed = externalInput.safeParse(rawInput);

    if (!parsed.success) {
      throw new BadRequestException('Invalid support ticket submission.');
    }

    const {
      name,
      email,
      subject,
      description,
      sectorId,
      submissionId,
      formVersion,
      answers,
    } = parsed.data;
    const lookup = {
      workspaceId,
      externalSubmissionId: submissionId.toLowerCase(),
    };
    const confirmation = (ticket: SupportTicketEntity) => {
      if (ticket.requesterEmail !== email) {
        throw new ConflictException(
          'This submission identifier has already been used.',
        );
      }

      return { id: ticket.id };
    };
    const existing = await this.dataSource.manager.findOneBy(
      SupportTicketEntity,
      lookup,
    );

    if (existing) {
      return confirmation(existing);
    }

    const validateForm = async (manager: EntityManager) => {
      const sector = await this.loadDestination(manager, workspaceId, sectorId);
      const result = validateSupportTicketFormSubmission(publicForm(sector), {
        version: formVersion,
        answers,
      });

      if (!result.ok) {
        if (result.code === 'FORM_CHANGED') {
          throw new ConflictException({
            message: 'The form has changed.',
            code: 'FORM_CHANGED',
          });
        }

        throw new BadRequestException(
          'The support ticket form answers are invalid.',
        );
      }

      return result.snapshot;
    };

    const uploads = await this.attachments.readUploads(rawUploads);
    const staged = uploads.length
      ? await this.attachments.stage(
          this.dataSource.manager,
          workspaceId,
          await validateForm(this.dataSource.manager),
          uploads,
        )
      : [];

    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, workspaceId);

      const previous = await manager.findOneBy(SupportTicketEntity, lookup);

      if (previous) {
        return confirmation(previous);
      }

      const snapshot = await validateForm(manager);

      await this.attachments.promote(manager, workspaceId, snapshot, staged);

      const ticket = await manager.save(SupportTicketEntity, {
        ...lookup,
        requesterUserId: null,
        externalRequesterName: name,
        requesterEmail: email,
        sectorId,
        subject,
        description,
        formSnapshot: snapshot,
        revision: 1,
        status: SupportTicketStatus.OPEN,
      });

      await recordSupportTicketEvent(
        manager,
        ticket,
        null,
        null,
        SupportTicketEventKind.OPENED,
      );

      return confirmation(ticket);
    });
  }

  async detail(access: PublicTicketAccess) {
    const manager = this.dataSource.manager;
    const ticket = await this.loadTicket(manager, access);
    const events = await manager.find(SupportTicketEventEntity, {
      where: [
        {
          workspaceId: ticket.workspaceId,
          ticketId: ticket.id,
          kind: SupportTicketEventKind.REQUESTER_REPLIED,
        },
        {
          workspaceId: ticket.workspaceId,
          ticketId: ticket.id,
          kind: SupportTicketEventKind.TEAM_REPLIED,
        },
      ],
      order: { revision: 'ASC' },
    });

    return {
      subject: ticket.subject,
      description: ticket.description,
      status: ticket.status,
      formSnapshot: ticket.formSnapshot,
      messages: events.map(({ revision, kind, body, createdAt }) => ({
        revision,
        fromTeam: kind === SupportTicketEventKind.TEAM_REPLIED,
        body,
        createdAt,
      })),
    };
  }

  reply(access: PublicTicketAccess, rawBody: string) {
    const body = cleanText(20000).safeParse(rawBody);

    if (!body.success) {
      throw new BadRequestException('Enter a reply.');
    }

    return this.change(
      access,
      SupportTicketEventKind.REQUESTER_REPLIED,
      (ticket) => {
        assertSupportTicketIsMutable(ticket.status);

        return ticket.status === SupportTicketStatus.WAITING_FOR_REQUESTER
          ? SupportTicketStatus.IN_PROGRESS
          : ticket.status;
      },
      body.data,
    );
  }

  transition(access: PublicTicketAccess, action: SupportTicketTransition) {
    return this.change(
      access,
      SupportTicketEventKind.STATUS_CHANGED,
      (ticket) =>
        getNextSupportTicketStatus(ticket.status, action, {
          canAttend: false,
          isRequester: true,
        }),
    );
  }

  async attachment(access: PublicTicketAccess, fileId: string) {
    const ticket = await this.loadTicket(this.dataSource.manager, access);
    const attachment = ticket.formSnapshot?.answers
      .flatMap(({ attachments }) => attachments ?? [])
      .find(({ id }) => id === fileId);

    if (!attachment) {
      throw new NotFoundException('Support ticket attachment not found.');
    }

    return attachment;
  }

  private async change(
    access: PublicTicketAccess,
    kind: SupportTicketEventKind,
    nextStatus: (ticket: SupportTicketEntity) => SupportTicketStatus,
    body?: string,
  ) {
    this.assertTrackingToken(access);

    return this.dataSource.transaction(async (manager) => {
      await lockSupportCenterWorkspace(manager, access.workspaceId);

      const ticket = await this.loadTicket(manager, access);
      const previous = { status: ticket.status, sectorId: ticket.sectorId };

      ticket.status = nextStatus(ticket);
      await recordSupportTicketEvent(
        manager,
        ticket,
        previous,
        null,
        kind,
        body ? { body } : {},
      );

      return true;
    });
  }

  private async loadDestination(
    manager: EntityManager,
    workspaceId: string,
    sectorId: string,
  ) {
    const sector = await manager.findOneBy(SupportSectorEntity, {
      id: sectorId,
      workspaceId,
      isActive: true,
      acceptsExternalRequests: true,
    });

    if (!sector) {
      throw new NotFoundException({
        message: 'This sector no longer accepts external tickets.',
        code: 'SECTOR_UNAVAILABLE',
      });
    }

    return sector;
  }

  private assertTrackingToken({
    workspaceId,
    ticketId,
    token,
  }: PublicTicketAccess) {
    if (!this.trackingTokens.matches(workspaceId, ticketId, token)) {
      throw new NotFoundException('Support ticket not found.');
    }
  }

  private async loadTicket(manager: EntityManager, access: PublicTicketAccess) {
    this.assertTrackingToken(access);
    await this.sectors.assertEnabled(access.workspaceId);

    const ticket = await manager.findOneBy(SupportTicketEntity, {
      id: access.ticketId,
      workspaceId: access.workspaceId,
      requesterEmail: Not(IsNull()),
      externalSubmissionId: Not(IsNull()),
    });

    if (!ticket) {
      throw new NotFoundException('Support ticket not found.');
    }

    return ticket;
  }
}
