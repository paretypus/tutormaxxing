"use client";

import { useState } from "react";
import { FieldError } from "@/components/forms/feedback";
import { inputClass, labelClass } from "@/components/forms/styles";
import {
  ENGLISH_LEVEL_LABELS,
  ENGLISH_LEVELS,
  type EnglishLevel,
} from "@/src/modules/students/domain/profile";

export interface StudentProfileDefaults {
  name?: string;
  grade?: string;
  school?: string;
  phone?: string;
  englishLevel?: EnglishLevel;
  guardianName?: string;
  guardianContact?: string;
  depositStatus?: string;
}

export function StudentProfileFields({
  errors,
  defaults = {},
  resetKey = 0,
}: {
  errors: Record<string, string>;
  defaults?: StudentProfileDefaults;
  resetKey?: number;
}) {
  const [name, setName] = useState(defaults.name ?? "");
  const [grade, setGrade] = useState(defaults.grade ?? "");
  const [school, setSchool] = useState(defaults.school ?? "");
  const [phone, setPhone] = useState(defaults.phone ?? "");
  const [englishLevel, setEnglishLevel] = useState<EnglishLevel>(defaults.englishLevel ?? "BASIC");
  const [guardianName, setGuardianName] = useState(defaults.guardianName ?? "");
  const [guardianContact, setGuardianContact] = useState(defaults.guardianContact ?? "");
  const [depositStatus, setDepositStatus] = useState(defaults.depositStatus ?? "");

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="student-name" className={labelClass}>
            Name
          </label>
          <input
            id="student-name"
            name="name"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "student-name-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-name-error" message={errors.name} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-grade" className={labelClass}>
            Grade
          </label>
          <input
            id="student-grade"
            name="grade"
            type="text"
            required
            placeholder="e.g. Form 2"
            value={grade}
            onChange={(event) => setGrade(event.target.value)}
            aria-invalid={Boolean(errors.grade)}
            aria-describedby={errors.grade ? "student-grade-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-grade-error" message={errors.grade} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-school" className={labelClass}>
            School
          </label>
          <input
            id="student-school"
            name="school"
            type="text"
            required
            value={school}
            onChange={(event) => setSchool(event.target.value)}
            aria-invalid={Boolean(errors.school)}
            aria-describedby={errors.school ? "student-school-error" : undefined}
            className={inputClass}
          />
          <FieldError id="student-school-error" message={errors.school} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="student-phone" className={labelClass}>
            Phone (optional)
          </label>
          <input
            id="student-phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className={inputClass}
          />
          <FieldError id="student-phone-error" message={errors.phone} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-english-level" className={labelClass}>
            English level
          </label>
          <select
            key={resetKey}
            id="student-english-level"
            name="englishLevel"
            value={englishLevel}
            onChange={(event) => setEnglishLevel(event.target.value as EnglishLevel)}
            aria-invalid={Boolean(errors.englishLevel)}
            aria-describedby={errors.englishLevel ? "student-english-level-error" : undefined}
            className={inputClass}
          >
            {ENGLISH_LEVELS.map((level) => (
              <option key={level} value={level}>
                {ENGLISH_LEVEL_LABELS[level]}
              </option>
            ))}
          </select>
          <FieldError id="student-english-level-error" message={errors.englishLevel} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="student-guardian-name" className={labelClass}>
            Guardian name (optional)
          </label>
          <input
            id="student-guardian-name"
            name="guardianName"
            type="text"
            value={guardianName}
            onChange={(event) => setGuardianName(event.target.value)}
            className={inputClass}
          />
          <FieldError id="student-guardian-name-error" message={errors.guardianName} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-guardian-contact" className={labelClass}>
            Guardian contact (optional)
          </label>
          <input
            id="student-guardian-contact"
            name="guardianContact"
            type="text"
            value={guardianContact}
            onChange={(event) => setGuardianContact(event.target.value)}
            className={inputClass}
          />
          <FieldError id="student-guardian-contact-error" message={errors.guardianContact} />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="student-deposit" className={labelClass}>
            Deposit status (optional)
          </label>
          <input
            id="student-deposit"
            name="depositStatus"
            type="text"
            placeholder="e.g. Paid, Pending"
            value={depositStatus}
            onChange={(event) => setDepositStatus(event.target.value)}
            className={inputClass}
          />
          <FieldError id="student-deposit-error" message={errors.depositStatus} />
        </div>
      </div>
    </div>
  );
}
