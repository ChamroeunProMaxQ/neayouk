import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { getSkipTake } from '@src/common/helper/pagination.helper.js';
import { Class } from './entity/class.entity.js';
import { StudentClass } from '@src/student/entity/student-class.entity.js';
import { ClassMapper } from './mapper/class.mapper.js';
import { StudentClassMapper } from '@src/student/mapper/student.mapper.js';
import type {
  CreateClassDto,
  UpdateClassDto,
  FindClassesDto,
} from './dto/class.dto.js';

import {
  applyBranchScoping,
  resolveBranchId,
  type AuthContext,
} from '@src/common/helper/branch-scoping.helper.js';

@Injectable()
export class ClassService {
  constructor(
    @InjectRepository(Class)
    private readonly classRepo: Repository<Class>,
    @InjectRepository(StudentClass)
    private readonly studentClassRepo: Repository<StudentClass>,
  ) {}

  async findAll(dto: FindClassesDto, currentUser?: AuthContext) {
    const {
      search,
      academicYear,
      semester,
      shift,
      gradeLevel,
      programId,
      program,
      status,
      teacherId,
      sortBy = 'id',
      sortOrder = 'DESC',
    } = dto;

    const query = this.classRepo
      .createQueryBuilder('class')
      .leftJoinAndSelect('class.enrollments', 'enrollments')
      .leftJoinAndSelect('class.program', 'program')
      .leftJoinAndSelect('class.teacher', 'teacher');

    applyBranchScoping(query, 'class', currentUser, dto.branchId);

    if (search) {
      query.andWhere(
        '(class.name LIKE :search OR class.code LIKE :search OR program.name LIKE :search OR class.gradeLevel LIKE :search OR class.room LIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (academicYear) {
      query.andWhere('class.academicYear = :academicYear', { academicYear });
    }

    if (semester) {
      query.andWhere('class.semester = :semester', { semester });
    }

    if (shift) {
      query.andWhere('class.shift = :shift', { shift });
    }

    if (gradeLevel) {
      query.andWhere('class.gradeLevel = :gradeLevel', { gradeLevel });
    }

    if (programId) {
      query.andWhere('class.programId = :programId', { programId });
    }

    if (teacherId) {
      query.andWhere('teacher.id = :teacherId', { teacherId });
    }

    if (program) {
      query.andWhere(
        '(program.name = :program OR class.programId = :programId)',
        {
          program,
          programId: Number(program) || null,
        },
      );
    }

    if (status) {
      query.andWhere('class.status = :status', { status });
    }

    query.orderBy(`class.${sortBy}`, sortOrder);

    const { skip, take } = getSkipTake(dto);
    query.skip(skip).take(take);

    const [entities, total] = await query.getManyAndCount();
    return [ClassMapper.toDtoList(entities), total];
  }

  async findOne(id: number) {
    const cls = await this.classRepo.findOne({
      where: { id },
      relations: ['enrollments', 'program', 'teacher'],
    });
    if (!cls) {
      throw new NotFoundException(`Class with ID ${id} not found`);
    }
    return ClassMapper.toDto(cls);
  }

  async create(dto: CreateClassDto, currentUser?: AuthContext) {
    if (dto.code) {
      const existing = await this.classRepo.findOne({
        where: { code: dto.code },
      });
      if (existing) {
        throw new ConflictException(
          `Class with code "${dto.code}" already exists`,
        );
      }
    }

    const { program: _program, ...data } = dto;
    const cls = this.classRepo.create({
      ...data,
      monthlyFee: dto.monthlyFee ?? 0,
      status: dto.status ?? 'ACTIVE',
      branchId: resolveBranchId(currentUser, dto.branchId),
    });
    const saved = await this.classRepo.save(cls);
    return this.findOne(saved.id);
  }

  async update(id: number, dto: UpdateClassDto) {
    const cls = await this.classRepo.findOne({
      where: { id },
      relations: ['enrollments', 'program', 'teacher'],
    });
    if (!cls) {
      throw new NotFoundException(`Class with ID ${id} not found`);
    }

    if (dto.code && dto.code !== cls.code) {
      const existing = await this.classRepo.findOne({
        where: { code: dto.code },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Class with code "${dto.code}" already exists`,
        );
      }
    }

    const { program: _program, ...data } = dto;

    this.classRepo.merge(cls, data);

    const saved = await this.classRepo.save(cls);
    return ClassMapper.toDto(saved);
  }

  async delete(id: number) {
    const cls = await this.classRepo.findOne({ where: { id } });
    if (!cls) {
      throw new NotFoundException(`Class with ID ${id} not found`);
    }
    await this.classRepo.softDelete(id);
    return { id, success: true };
  }

  async getStudents(id: number) {
    const cls = await this.classRepo.findOne({ where: { id } });
    if (!cls) {
      throw new NotFoundException(`Class with ID ${id} not found`);
    }
    const enrollments = await this.studentClassRepo.find({
      where: { classId: id },
      relations: ['student'],
      order: { enrolledAt: 'DESC' },
    });
    return StudentClassMapper.toDtoList(enrollments);
  }
}
