import { getStudentAssessment } from "../../utils/studentAssessment";
import {
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";


// ======================================================
// STUDENT TABLE
// ======================================================

function StudentTable({
  students,
  onViewStudent,
  matchReasons,
}) {
  return (
    <div className="student-table-wrapper">

      <table className="student-table">

        {/* ==============================================
            HEADER
        ============================================== */}

        <thead>

          <tr>

            <th>
              MSSV
            </th>

            <th>
              Sinh viên
            </th>

            <th>
              Chuyên cần
            </th>

            <th>
              Đã nộp / tổng bài
            </th>

            <th>
              Điểm TB
            </th>

            <th>
              Trạng thái theo ngưỡng
            </th>

            {matchReasons && <th>Lý do khớp</th>}
            <th></th>

          </tr>

        </thead>


        {/* ==============================================
            BODY
        ============================================== */}

        <tbody>
          {students.length === 0 ? (
            <tr>
              <td
                colSpan={matchReasons ? 8 : 7}
                style={{
                  textAlign: "center",
                  padding: "36px 16px",
                  color: "#66736b",
                  fontSize: "14px",
                }}
              >
                Không có dữ liệu sinh viên cho môn học và khóa này.
              </td>
            </tr>
          ) : (
            students.map((student) => {

              const status =
                getStudentAssessment(
                  student
                );


              // ==========================================
              // ATTENDANCE
              // ==========================================

              const hasAttendance =
                student.attendance !==
                  null &&
                student.attendance !==
                  undefined;


              const attendanceValue =
                hasAttendance
                  ? Number(
                      student.attendance
                    )
                  : null;


              // ==========================================
              // SUBMISSION
              // ==========================================

              const submissionRate =
                Number(
                  student.submissionRate ??
                    0
                );


              // ==========================================
              // SCORE
              // ==========================================

              const hasScore =
                student.averageScore !==
                  null &&
                student.averageScore !==
                  undefined;


              const averageScore =
                hasScore
                  ? Number(
                      student.averageScore
                    )
                  : null;


              // ==========================================
              // AVATAR
              // ==========================================

              const avatarLetter =
                student.fullName
                  ?.trim()
                  .split(" ")
                  .slice(-1)[0]
                  ?.charAt(0)
                  ?.toUpperCase() ||
                "S";


              return (
                <tr
                  key={
                    student.id
                  }
                >

                  {/* ===============================
                      MSSV
                  =============================== */}

                  <td>

                    <span className="student-code">
                      {student.studentCode}
                    </span>

                  </td>


                  {/* ===============================
                      STUDENT
                  =============================== */}

                  <td>

                    <div className="student-profile">

                      <div className="student-avatar">
                        {avatarLetter}
                      </div>


                      <div>

                        <strong>
                          {student.fullName}
                        </strong>


                        <span>
                          {student.email}
                        </span>

                      </div>

                    </div>

                  </td>


                  {/* ===============================
                      ATTENDANCE
                  =============================== */}

                  <td>

                    <div className="student-progress">

                      <div className="progress-header">

                        <strong>
                          {hasAttendance
                            ? `${attendanceValue}%`
                            : "—"}
                        </strong>

                      </div>


                      <div className="progress-track">

                        <span
                          style={{
                            width:
                              hasAttendance
                                ? `${Math.min(
                                    100,
                                    Math.max(
                                      0,
                                      attendanceValue
                                    )
                                  )}%`
                                : "0%",
                          }}
                        />

                      </div>

                    </div>

                  </td>


                  {/* ===============================
                      SUBMISSION
                  =============================== */}

                  <td>

                    <div className="student-progress">

                      <div className="progress-header">

                        <strong>
                          {submissionRate}%
                        </strong>

                      </div>


                      <div className="progress-track">

                        <span
                          style={{
                            width:
                              `${Math.min(
                                100,
                                Math.max(
                                  0,
                                  submissionRate
                                )
                              )}%`,
                          }}
                        />

                      </div>

                    </div>

                  </td>


                  {/* ===============================
                      SCORE
                  =============================== */}

                  <td>

                    <strong className="student-score">

                      {hasScore
                        ? averageScore.toFixed(
                            1
                          )
                        : "—"}

                    </strong>

                  </td>


                  {/* ===============================
                      STATUS
                  =============================== */}

                  <td>

                    <span
                      className={`student-status ${status.key}`}
                    >
                      {status.label}
                    </span>

                  </td>


                  {/* ===============================
                      ACTIONS
                  =============================== */}

                  {matchReasons && (
                    <td>{matchReasons.get(String(student.id))?.map(reason => <div key={reason}>{reason}</div>)}</td>
                  )}
                  <td>

                    <div className="student-actions">

                      <button
                        type="button"
                        className="student-more-button"
                        title="Tùy chọn"
                      >
                        <MoreHorizontal
                          size={17}
                        />
                      </button>


                      <button
                        type="button"
                        className="student-detail-button"
                        onClick={() =>
                          onViewStudent(
                            student
                          )
                        }
                        title="Xem hồ sơ phân tích"
                      >
                        <ChevronRight
                          size={17}
                        />
                      </button>

                    </div>

                  </td>

                </tr>
              );
            })
          )}

        </tbody>

      </table>

    </div>
  );
}


export default StudentTable;
