import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  NotFoundException,
} from '@nestjs/common';
import { ClassService } from './class.service.js';
import { SemesterEnum, ShiftEnum } from '@repo/contracts';

describe('ClassService', () => {
  let service: ClassService;
  let mockClassRepo: any;
  let mockStudentClassRepo: any;

  beforeEach(() => {
    mockClassRepo = {
      createQueryBuilder: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((dto) => ({ id: 1, uuid: 'cls-uuid-1', ...dto })),
      save: vi.fn((entity) =>
        Promise.resolve({ id: entity.id || 1, ...entity }),
      ),
      softDelete: vi.fn().mockResolvedValue({ affected: 1 }),
    };

    mockStudentClassRepo = {
      find: vi.fn(),
    };

    service = new ClassService(
      mockClassRepo,
      mockStudentClassRepo,
    );
  });

  // 1. Happy Path
  describe('Happy Path (200/201 Success)', () => {
    it('should create a class with default values', async () => {
      const dto = {
        name: 'Primary - Grade 1A',
        code: 'G1-A',
        gradeLevel: '1',
        program: 'Primary',
        shift: ShiftEnum.MORNING,
        startTime: '07:30',
        endTime: '11:30',
        academicYear: '2025-2026',
        semester: SemesterEnum.SEMESTER_1,
        monthlyFee: 65.0,
      };

      mockClassRepo.findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({
        id: 1,
        name: 'Primary - Grade 1A',
        enrollments: [],
      });

      const result = await service.create(dto as any);
      expect(result).toBeDefined();
      expect((result as any).name).toBe('Primary - Grade 1A');
      expect(mockClassRepo.create).toHaveBeenCalled();
      expect(mockClassRepo.save).toHaveBeenCalled();
    });

    it('should find one class by ID with relations', async () => {
      const mockClass = {
        id: 1,
        uuid: 'cls-uuid-1',
        name: 'Primary - Grade 1A',
        enrollments: [
          {
            id: 1,
            status: 'ENROLLED',
            student: { id: 101, firstName: 'Sokha' },
          },
        ],
      };
      mockClassRepo.findOne.mockResolvedValue(mockClass);

      const result = await service.findOne(1);
      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.name).toBe('Primary - Grade 1A');
      expect(mockClassRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['enrollments', 'program', 'teacher'],
      });
    });

    it('should retrieve student roster for a class', async () => {
      mockClassRepo.findOne.mockResolvedValue({ id: 1, name: 'Grade 1A' });
      mockStudentClassRepo.find.mockResolvedValue([
        {
          id: 1,
          studentId: 101,
          student: { firstName: 'Sokha', lastName: 'Chan' },
          status: 'ENROLLED',
        },
      ]);

      const result = await service.getStudents(1);
      expect(result).toHaveLength(1);
      expect(result?.[0]?.student?.firstName).toBe('Sokha');
    });
  });

  // 2. Not Found (404)
  describe('Not Found (404)', () => {
    it('should throw NotFoundException when class ID does not exist', async () => {
      mockClassRepo.findOne.mockResolvedValue(null);
      await expect(service.findOne(99999)).rejects.toThrow(NotFoundException);
    });
  });

  // 5. Edge & Boundary Limits
  describe('Edge & Boundary Limits', () => {
    it('should handle class with empty enrollments and calculate studentCount as 0', async () => {
      const mockClass = {
        id: 2,
        uuid: 'cls-uuid-2',
        name: 'Empty Class',
        enrollments: [],
      };
      mockClassRepo.findOne.mockResolvedValue(mockClass);

      const res = await service.findOne(2);
      expect(res.studentCount).toBe(0);
    });
  });
});
