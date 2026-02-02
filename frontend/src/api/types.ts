export interface Department {
  id: string;
  name: string;
  shortName?: string | null;
}

export interface Instructor {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  department: Department;
}

export interface Course {
  id: string;
  departmentShortCode: string;
  courseCode: string;
  name: string;
  term: number;
  departments?: Department[];
  instructor?: Instructor | null;
  examSetting?: ExamSetting | null;
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  examCapacity: number;
  location?: string | null;
  roomType: string;
}

export interface ExamSlot {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface Exam {
  id: string;
  course: Course;
  room: Room;
  slot: ExamSlot;
  allocatedCount: number;
  sessionId?: string | null;
}

export interface ExamSetting {
  id: string;
  courseId: string;
  course?: Course;
  durationMinutes: number;
  requiredRoomType?: string | null;
  studentCount: number;
}

export interface AuthResponse {
  token: string;
}
