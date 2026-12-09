import bcrypt from "bcryptjs";
import pool from "../../config/database.js";
import { generateAuthToken } from "../services/tokenService.js";
import { activateStudent } from "../services/studentActivationService.js";

export async function login(req, res) {
  try {
    const { username, password, newPassword } = req.body ?? {};

    if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.",
      });
    }

    const [rows] = await pool.query(
      `
      SELECT
        a.Account_ID,
        a.Username,
        a.Password_Hash,
        a.Role,
        a.Is_Active AS Account_Is_Active,

        u.User_Key,
        u.Moodle_User_ID,
        u.Full_Name,
        u.Email,
        u.Primary_Role,
        u.Is_Active AS User_Is_Active

      FROM App_User_Account a

      INNER JOIN Dim_User u
        ON u.User_Key = a.User_Key

      WHERE LOWER(a.Username) = LOWER(?)

      LIMIT 1
      `,
      [username.trim()]
    );

    if (rows.length === 0) {
      const activation = await activateStudent(username.trim(), password, newPassword);
      if (activation) {
        const { status, ...body } = activation;
        return res.status(status).json({ success: status === 200, ...body });
      }
      return res.status(401).json({
        success: false,
        message:
          "Tên đăng nhập hoặc mật khẩu không đúng.",
      });
    }

    const account = rows[0];

    if (
      !account.Account_Is_Active ||
      !account.User_Is_Active
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Tài khoản hiện đang bị khóa.",
      });
    }

    const passwordMatched =
      await bcrypt.compare(
        password,
        account.Password_Hash
      );

    if (!passwordMatched) {
      return res.status(401).json({
        success: false,
        message:
          "Tên đăng nhập hoặc mật khẩu không đúng.",
      });
    }

    const token = generateAuthToken({
      userKey: account.User_Key,
      moodleUserId: account.Moodle_User_ID,
      username: account.Username,
      role: account.Role,
    });

    return res.json({
      success: true,
      message: "Đăng nhập thành công.",
      token,
      user: {
        userKey: account.User_Key,
        moodleUserId:
          account.Moodle_User_ID,
        username:
          account.Username,
        fullName:
          account.Full_Name,
        email:
          account.Email,
        role:
          account.Role,
        primaryRole:
          account.Primary_Role,
      },
    });
  } catch (error) {
    console.error("Lỗi login:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể đăng nhập.",
      error: error.message,
    });
  }
}

// Microsoft sign-in for Power BI is handled separately in the browser.
export function loginWithMicrosoft(_req, res) {
  return res.status(410).json({
    success: false,
    message: "Cổng LMS sử dụng tài khoản LMS. Để xem Power BI, đăng nhập Microsoft trong khung báo cáo.",
  });
}

// ============================================================
// ĐĂNG NHẬP BẰNG GOOGLE IDENTITY (OIDC THỰC TẾ)
// ============================================================
export async function loginWithGoogle(req, res) {
  try {
    const { credential, accessToken } = req.body;

    if (!credential && !accessToken) {
      return res.status(400).json({
        success: false,
        message: "Thiếu mã xác thực Google (ID Token hoặc Access Token).",
      });
    }

    let verifiedEmail = "";
    let displayName = "";

    // 1. Kiểm chứng ID Token với Google TokenInfo API chính thức
    if (credential) {
      const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
      const googleRes = await fetch(verifyUrl);

      if (!googleRes.ok) {
        return res.status(401).json({
          success: false,
          message: "Mã xác thực Google không hợp lệ hoặc đã hết hạn.",
        });
      }

      const tokenData = await googleRes.json();

      // Kiểm tra email_verified
      if (tokenData.email_verified !== "true" && tokenData.email_verified !== true) {
        return res.status(401).json({
          success: false,
          message: "Email Google chưa được xác minh bởi Google.",
        });
      }

      // Kiểm tra audience nếu backend có cấu hình GOOGLE_CLIENT_ID
      const expectedClientId = process.env.GOOGLE_CLIENT_ID;
      if (expectedClientId && tokenData.aud !== expectedClientId) {
        return res.status(401).json({
          success: false,
          message: "Google Client ID (aud) không khớp với cấu hình hệ thống.",
        });
      }

      verifiedEmail = (tokenData.email || "").toLowerCase().trim();
      displayName = tokenData.name || "";
    } else if (accessToken) {
      // 2. Xác thực bằng Google UserInfo qua Access Token
      const userinfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!userinfoRes.ok) {
        return res.status(401).json({
          success: false,
          message: "Google Access Token không hợp lệ.",
        });
      }

      const userInfo = await userinfoRes.json();
      verifiedEmail = (userInfo.email || "").toLowerCase().trim();
      displayName = userInfo.name || "";
    }

    if (!verifiedEmail) {
      return res.status(400).json({
        success: false,
        message: "Không thể lấy thông tin email từ Google.",
      });
    }

    // 3. Tra cứu người dùng trong CSDL LMS qua Email
    const [rows] = await pool.query(
      `
      SELECT
        a.Account_ID,
        a.Username,
        a.Role,
        a.Is_Active AS Account_Is_Active,

        u.User_Key,
        u.Moodle_User_ID,
        u.Full_Name,
        u.Email,
        u.Primary_Role,
        u.Is_Active AS User_Is_Active

      FROM App_User_Account a

      INNER JOIN Dim_User u
        ON u.User_Key = a.User_Key

      WHERE LOWER(u.Email) = LOWER(?)

      LIMIT 2
      `,
      [verifiedEmail]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Tài khoản Google (${verifiedEmail}) chưa được liên kết với bất kỳ tài khoản LMS nào trong hệ thống. Vui lòng liên hệ Quản trị viên để đăng ký.`,
      });
    }

    if (rows.length > 1) {
      return res.status(409).json({
        success: false,
        message: "Email này đang liên kết với nhiều tài khoản LMS. Vui lòng dùng tên đăng nhập LMS.",
      });
    }

    const account = rows[0];

    if (!account.Account_Is_Active || !account.User_Is_Active) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản LMS liên kết hiện đang bị khóa.",
      });
    }

    const token = generateAuthToken({
      userKey: account.User_Key,
      moodleUserId: account.Moodle_User_ID,
      username: account.Username,
      role: account.Role,
    });

    return res.json({
      success: true,
      message: "Đăng nhập Google thành công.",
      token,
      user: {
        userKey: account.User_Key,
        moodleUserId: account.Moodle_User_ID,
        username: account.Username,
        fullName: account.Full_Name || displayName,
        email: account.Email,
        role: account.Role,
        primaryRole: account.Primary_Role,
      },
    });
  } catch (error) {
    console.error("Lỗi đăng nhập Google:", error);
    return res.status(500).json({
      success: false,
      message: "Lỗi hệ thống khi xác thực tài khoản Google.",
      error: error.message,
    });
  }
}

// ============================================================
// LẤY DEMO SESSION TOKEN (CHO KIỂM THỬ VÀ DEMO CỤC BỘ)
// ============================================================
export async function getDemoSessionToken(req, res) {
  try {
    // BẢO MẬT P0: Mặc định vô hiệu hóa hoàn toàn endpoint này trên mọi cấu hình thông thường và Production
    const isDev = process.env.NODE_ENV === "development";
    const isDemoEnabled = process.env.ENABLE_DEMO_TOKEN === "true";

    if (!isDev || !isDemoEnabled) {
      return res.status(403).json({
        success: false,
        message:
          "API cấp token demo đã bị vô hiệu hóa vì lý do bảo mật. Vui lòng đăng nhập qua hệ thống xác thực chuẩn (/api/auth/login hoặc SSO).",
      });
    }

    // Nếu cấu hình DEMO_SECRET_KEY, bắt buộc client phải gửi kèm header 'x-dev-demo-key'
    const requiredDemoKey = process.env.DEMO_SECRET_KEY;
    const providedDemoKey = req.headers["x-dev-demo-key"];

    if (!requiredDemoKey || !providedDemoKey || providedDemoKey !== requiredDemoKey) {
      return res.status(403).json({
        success: false,
        message:
          "Từ chối truy cập: Khóa xác thực demo (x-dev-demo-key) không hợp lệ hoặc bị thiếu.",
      });
    }

    const { username = "gv_nguyenan" } = req.body;

    const [rows] = await pool.query(
      `
      SELECT
        a.Account_ID,
        a.Username,
        a.Role,
        a.Is_Active AS Account_Is_Active,
        u.User_Key,
        u.Moodle_User_ID,
        u.Full_Name,
        u.Email,
        u.Primary_Role,
        u.Is_Active AS User_Is_Active
      FROM App_User_Account a
      INNER JOIN Dim_User u
        ON u.User_Key = a.User_Key
      WHERE LOWER(a.Username) = LOWER(?)
      LIMIT 1
      `,
      [username.trim()]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Không tìm thấy tài khoản '${username}'.`,
      });
    }

    const account = rows[0];

    if (!account.Account_Is_Active || !account.User_Is_Active) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản hiện đang bị khóa.",
      });
    }

    const token = generateAuthToken({
      userKey: account.User_Key,
      moodleUserId: account.Moodle_User_ID,
      username: account.Username,
      role: account.Role,
    });

    return res.json({
      success: true,
      message: "Lấy demo session token thành công.",
      token,
      user: {
        userKey: account.User_Key,
        moodleUserId: account.Moodle_User_ID,
        username: account.Username,
        fullName: account.Full_Name,
        email: account.Email,
        role: account.Role,
        primaryRole: account.Primary_Role,
      },
    });
  } catch (error) {
    console.error("Lỗi getDemoSessionToken:", error);
    return res.status(500).json({
      success: false,
      message: "Không thể lấy demo session token.",
      error: error.message,
    });
  }
}