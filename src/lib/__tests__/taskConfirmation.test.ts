import { describe, expect, it } from 'vitest';
import { applyTaskConfirmation, canConfirmTask, rejectTask } from '../taskConfirmation';
import type { TaskItem } from '../../types/models';

function makePendingTask(): TaskItem {
  return {
    id: 't1',
    classId: 'c1',
    title: 'DBMS Mini Project',
    type: 'project',
    subject: 'DBMS',
    dueAt: '2026-12-14T17:00:00+05:30',
    effortHours: 4,
    createdBy: 'poster-1',
    source: 'text',
    rawText: 'DBMS mini project submission Monday 5pm',
    status: 'pending',
    confirmations: [],
    confirmationNames: {},
    createdAt: '2026-12-11T09:00:00+05:30',
  };
}

describe('task confirmation rules', () => {
  it('prevents the task poster from confirming their own task even if student', () => {
    const task = makePendingTask();
    expect(canConfirmTask(task, 'poster-1', 'student')).toBe(false);
    expect(() => applyTaskConfirmation(task, 'poster-1', 'Arun', 'student')).toThrow();
  });

  it('keeps task pending after 1 student confirmation and confirms on 2nd distinct classmate', () => {
    const task = makePendingTask();
    const afterFirst = applyTaskConfirmation(task, 'peer-1', 'Karthik', 'student');
    expect(afterFirst.status).toBe('pending');
    expect(afterFirst.confirmations).toEqual(['peer-1']);

    // Same student cannot confirm twice
    expect(canConfirmTask(afterFirst, 'peer-1', 'student')).toBe(false);
    expect(() => applyTaskConfirmation(afterFirst, 'peer-1', 'Karthik', 'student')).toThrow();

    // Second distinct classmate confirms
    const afterSecond = applyTaskConfirmation(afterFirst, 'peer-2', 'Priya', 'student');
    expect(afterSecond.status).toBe('confirmed');
    expect(afterSecond.confirmations).toEqual(['peer-1', 'peer-2']);
  });

  it('immediately confirms when a captain or teacher approves', () => {
    const task = makePendingTask();
    const byCaptain = applyTaskConfirmation(task, 'cap-1', 'Divya', 'captain');
    expect(byCaptain.status).toBe('confirmed');
    expect(byCaptain.confirmations).toEqual(['cap-1']);

    const byTeacher = applyTaskConfirmation(makePendingTask(), 'prof-1', 'Prof. Senthil', 'teacher');
    expect(byTeacher.status).toBe('confirmed');
  });

  it('allows captain, teacher, or poster to reject a pending task', () => {
    const task = makePendingTask();
    expect(rejectTask(task, 'cap-1', 'captain').status).toBe('rejected');
    expect(rejectTask(task, 'poster-1', 'student').status).toBe('rejected');
    expect(() => rejectTask(task, 'peer-1', 'student')).toThrow();
  });
});
