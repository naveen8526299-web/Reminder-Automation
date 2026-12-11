import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canCreateCompletion,
  canReadClassData,
  canTransitionTaskConfirmation,
  canWriteUserDoc,
} from '../permissionRules';
import type { ClassGroup, TaskItem } from '../../types/models';

const sampleClass: ClassGroup = {
  id: 'c1',
  name: 'III CSE B',
  inviteCode: 'CSEB26',
  ownerId: 'teacher-1',
  members: {
    'teacher-1': 'teacher',
    'captain-1': 'captain',
    'student-1': 'student',
    'student-2': 'student',
    'student-3': 'student',
  },
  memberProfiles: {},
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

const sampleTask: TaskItem = {
  id: 't1',
  classId: 'c1',
  title: 'DSA Record',
  type: 'assignment',
  subject: 'DSA',
  dueAt: '2026-12-12T12:00:00Z',
  effortHours: 2,
  createdBy: 'student-1',
  source: 'text',
  rawText: 'DSA record due tomorrow',
  status: 'pending',
  confirmations: [],
  createdAt: '2026-12-11T08:00:00Z',
};

describe('permission rules and Firestore/Storage rule contracts', () => {
  it('allows only class members to read class data', () => {
    expect(canReadClassData('student-1', sampleClass)).toBe(true);
    expect(canReadClassData('outsider-99', sampleClass)).toBe(false);
    expect(canReadClassData(null, sampleClass)).toBe(false);
  });

  it('allows users to write only their own user and completion docs', () => {
    expect(canWriteUserDoc('student-1', 'student-1')).toBe(true);
    expect(canWriteUserDoc('student-1', 'student-2')).toBe(false);
    expect(canCreateCompletion('student-1', 'student-1', sampleClass)).toBe(true);
    expect(canCreateCompletion('student-1', 'student-2', sampleClass)).toBe(false);
    expect(canCreateCompletion('outsider-99', 'outsider-99', sampleClass)).toBe(false);
  });

  it('enforces task confirmation transitions: captain/teacher OR 2 non-poster classmates', () => {
    expect(
      canTransitionTaskConfirmation({
        actorUid: 'student-1',
        classGroup: sampleClass,
        prevTask: sampleTask,
        nextStatus: 'confirmed',
        nextConfirmations: ['student-1'],
      }),
    ).toBe(false);

    expect(
      canTransitionTaskConfirmation({
        actorUid: 'student-2',
        classGroup: sampleClass,
        prevTask: sampleTask,
        nextStatus: 'confirmed',
        nextConfirmations: ['student-2'],
      }),
    ).toBe(false);

    expect(
      canTransitionTaskConfirmation({
        actorUid: 'student-2',
        classGroup: sampleClass,
        prevTask: sampleTask,
        nextStatus: 'pending',
        nextConfirmations: ['student-2'],
      }),
    ).toBe(true);

    expect(
      canTransitionTaskConfirmation({
        actorUid: 'student-3',
        classGroup: sampleClass,
        prevTask: { ...sampleTask, confirmations: ['student-2'] },
        nextStatus: 'confirmed',
        nextConfirmations: ['student-2', 'student-3'],
      }),
    ).toBe(true);

    expect(
      canTransitionTaskConfirmation({
        actorUid: 'captain-1',
        classGroup: sampleClass,
        prevTask: sampleTask,
        nextStatus: 'confirmed',
        nextConfirmations: ['captain-1'],
      }),
    ).toBe(true);
  });

  it('ships Firestore and Storage rules enforcing class membership and self-writes', () => {
    const fsRules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
    expect(fsRules).toContain('isClassMember');
    expect(fsRules).toContain('isOwner(uid)');
    expect(fsRules).toContain('isCaptainOrTeacher');
    expect(fsRules).toContain('request.resource.data.confirmations.size() >= 2');

    const stRules = readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8');
    expect(stRules).toContain('request.auth.uid == uid');
    expect(stRules).toContain('5 * 1024 * 1024');
  });
});
