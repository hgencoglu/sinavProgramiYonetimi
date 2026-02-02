import { ApiClient } from "./ApiClient";
import { getToken } from "./auth";
import {
  Course,
  Department,
  Exam,
  ExamSetting,
  ExamSlot,
  Instructor,
  Room,
} from "./types";

export class ApiService {
  constructor(private client: ApiClient) {}

  login(username: string, password: string, authMode?: "ldap" | "local") {
    return this.client.request<{ token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password, authMode }),
    });
  }

  listDepartments() {
    return this.client.request<Department[]>("/api/departments");
  }

  createDepartment(input: { name: string }) {
    return this.client.request<Department>("/api/departments", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateDepartment(id: string, input: { name: string }) {
    return this.client.request<Department>(`/api/departments/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteDepartment(id: string) {
    return this.client.request<void>(`/api/departments/${id}`, {
      method: "DELETE",
    });
  }

  listInstructors() {
    return this.client.request<Instructor[]>("/api/instructors");
  }

  createInstructor(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string | null;
    departmentId: string;
  }) {
    return this.client.request<Instructor>("/api/instructors", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateInstructor(
    id: string,
    input: {
      firstName: string;
      lastName: string;
      email: string;
      phone?: string | null;
      departmentId: string;
    }
  ) {
    return this.client.request<Instructor>(`/api/instructors/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteInstructor(id: string) {
    return this.client.request<void>(`/api/instructors/${id}`, {
      method: "DELETE",
    });
  }

  listCourses() {
    return this.client.request<Course[]>("/api/courses");
  }

  createCourse(input: {
    departmentShortCode: string;
    courseCode: string;
    name: string;
    term: number;
    departmentIds?: string[];
    instructorId?: string | null;
  }) {
    return this.client.request<Course>("/api/courses", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateCourse(
    id: string,
    input: {
      departmentShortCode: string;
      courseCode: string;
      name: string;
      term: number;
      departmentIds?: string[];
      instructorId?: string | null;
    }
  ) {
    return this.client.request<Course>(`/api/courses/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteCourse(id: string) {
    return this.client.request<void>(`/api/courses/${id}`, {
      method: "DELETE",
    });
  }

  listRooms() {
    return this.client.request<Room[]>("/api/rooms");
  }

  createRoom(input: {
    name: string;
    capacity: number;
    examCapacity?: number;
    location?: string | null;
    roomType?: string | null;
  }) {
    return this.client.request<Room>("/api/rooms", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateRoom(
    id: string,
    input: {
      name: string;
      capacity: number;
      examCapacity?: number;
      location?: string | null;
      roomType?: string | null;
    }
  ) {
    return this.client.request<Room>(`/api/rooms/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteRoom(id: string) {
    return this.client.request<void>(`/api/rooms/${id}`, {
      method: "DELETE",
    });
  }

  listExamSlots() {
    return this.client.request<ExamSlot[]>("/api/exam-slots");
  }

  createExamSlot(input: { dayOfWeek: number; startTime: string; endTime: string }) {
    return this.client.request<ExamSlot>("/api/exam-slots", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateExamSlot(
    id: string,
    input: { dayOfWeek: number; startTime: string; endTime: string }
  ) {
    return this.client.request<ExamSlot>(`/api/exam-slots/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteExamSlot(id: string) {
    return this.client.request<void>(`/api/exam-slots/${id}`, {
      method: "DELETE",
    });
  }

  listExams() {
    return this.client.request<Exam[]>("/api/exams");
  }

  listExamSettings() {
    return this.client.request<ExamSetting[]>("/api/exam-settings");
  }

  upsertExamSetting(input: {
    courseId: string;
    durationMinutes: number;
    requiredRoomType?: string | null;
    studentCount: number;
  }) {
    return this.client.request<ExamSetting>("/api/exam-settings", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  createExam(input: {
    courseId: string;
    slotId: string;
    roomId: string;
    allocatedCount?: number;
    sessionId?: string;
  }) {
    return this.client.request<{ exam: Exam; warning?: string }>("/api/exams", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  updateExam(
    id: string,
    input: { courseId: string; slotId: string; roomId: string; allocatedCount?: number }
  ) {
    return this.client.request<{ exam: Exam; warning?: string }>(`/api/exams/${id}`, {
      method: "PUT",
      body: JSON.stringify(input),
    });
  }

  deleteExam(id: string, scope: "group" | "room" = "group") {
    const query = scope === "room" ? "?scope=room" : "";
    return this.client.request<void>(`/api/exams/${id}${query}`, {
      method: "DELETE",
    });
  }
}

const rawBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";
const baseUrl = rawBaseUrl.startsWith("/")
  ? rawBaseUrl
  : rawBaseUrl.startsWith("http")
    ? rawBaseUrl
    : `http://${rawBaseUrl}`;
export const apiService = new ApiService(new ApiClient(baseUrl, getToken));
