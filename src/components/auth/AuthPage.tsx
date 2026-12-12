/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User } from '../../types/index.ts';
import {
  GraduationCap,
  Shield,
  KeyRound,
  Mail,
  Lock,
  Phone,
  User as UserIcon,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Eye,
  EyeOff,
  Clock,
  Moon,
  Sun,
  HelpCircle,
  Building2,
  X,
  Briefcase,
} from 'lucide-react';
import { HorizontalScrollNav } from '../common/HorizontalScrollNav.tsx';
import { resolveSupabaseAuthClient } from '../../lib/supabaseClient.ts';

interface Props {
  onLoginSuccess: (user: User) => void;
  availableStaff?: User[];
}

export type RoleTab = 'student' | 'faculty' | 'hod' | 'admin';
type PortalAuthMode = 'login' | 'register' | 'verifyOtp' | 'forgotEmail' | 'forgotOtp' | 'forgotReset';

export const AuthPage: React.FC<Props> = ({ onLoginSuccess }) => {
  // Active Role Selection Tab: Student | Faculty | HOD | Admin
  const [activeRoleTab, setActiveRoleTab] = useState<RoleTab>('student');

  // Student, Faculty & HOD Modes
  const [studentMode, setStudentMode] = useState<PortalAuthMode>('login');
  const [facultyMode, setFacultyMode] = useState<PortalAuthMode>('login');
  const [hodMode, setHodMode] = useState<'login' | 'forgotEmail' | 'forgotOtp' | 'forgotReset'>('login');

  // Theme toggle state (Deep Obsidian vs Midnight Charcoal)
  const [isObsidianTheme, setIsObsidianTheme] = useState(true);

  // Student Login State
  const [studentEmail, setStudentEmail] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [showStudentPass, setShowStudentPass] = useState(false);
  const [studentRememberMe, setStudentRememberMe] = useState(false);
  const [studentLoginLoading, setStudentLoginLoading] = useState(false);
  const [studentLoginError, setStudentLoginError] = useState('');
  const [studentRegSuccessMsg, setStudentRegSuccessMsg] = useState('');

  // Student Registration State
  const [regName, setRegName] = useState('');
  const [regUsn, setRegUsn] = useState('');
  const [regCourse, setRegCourse] = useState('Master of Computer Applications (MCA)');
  const [regDept, setRegDept] = useState('dept-mca-01');
  const [regSemester, setRegSemester] = useState('3');
  const [regSpecialization, setRegSpecialization] = useState('AI & ML');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState('');

  // Faculty Registration State
  const [facRegName, setFacRegName] = useState('');
  const [facRegEmpId, setFacRegEmpId] = useState('');
  const [facRegEmail, setFacRegEmail] = useState('');
  const [facRegPhone, setFacRegPhone] = useState('');
  const [facRegPassword, setFacRegPassword] = useState('');
  const [facRegConfirmPassword, setFacRegConfirmPassword] = useState('');
  const [showFacRegPass, setShowFacRegPass] = useState(false);
  const [facRegLoading, setFacRegLoading] = useState(false);
  const [facRegError, setFacRegError] = useState('');

  // Shared Supabase Email OTP Registration Verification State (no passwords/OTPs stored in localStorage)
  const [regOtpRole, setRegOtpRole] = useState<'STUDENT' | 'FACULTY'>('STUDENT');
  const [regOtpEmail, setRegOtpEmail] = useState('');
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpLoading, setRegOtpLoading] = useState(false);
  const [regOtpResendLoading, setRegOtpResendLoading] = useState(false);
  const [regOtpError, setRegOtpError] = useState('');
  const [regOtpInfo, setRegOtpInfo] = useState('');
  const [regOtpCooldown, setRegOtpCooldown] = useState<number>(0);
  const [regPendingMeta, setRegPendingMeta] = useState<{
    fullName: string;
    usn?: string;
    employeeId?: string;
    departmentId?: string;
    semester?: number;
    specialization?: string;
    phone?: string;
  } | null>(null);

  // Shared Supabase Forgot Password State (Student & Faculty ONLY)
  const [fpEmail, setFpEmail] = useState('');
  const [fpOtpCode, setFpOtpCode] = useState('');
  const [fpRecoveryAccessToken, setFpRecoveryAccessToken] = useState('');
  const [fpRecoveryRefreshToken, setFpRecoveryRefreshToken] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [showFpNewPass, setShowFpNewPass] = useState(false);
  const [showFpConfirmPass, setShowFpConfirmPass] = useState(false);
  const [fpLoading, setFpLoading] = useState(false);
  const [fpResendLoading, setFpResendLoading] = useState(false);
  const [fpError, setFpError] = useState('');
  const [fpInfo, setFpInfo] = useState('');
  const [fpCooldown, setFpCooldown] = useState<number>(0);

  // Faculty / Lecturer Login State (Email / Employee ID & Password, matching Student Login)
  const [facultyEmail, setFacultyEmail] = useState('');
  const [facultyPassword, setFacultyPassword] = useState('');
  const [showFacultyPass, setShowFacultyPass] = useState(false);
  const [facultyRememberMe, setFacultyRememberMe] = useState(false);
  const [facultyLoginLoading, setFacultyLoginLoading] = useState(false);
  const [facultyLoginError, setFacultyLoginError] = useState('');

  // HOD Login State
  const [hodLoginId, setHodLoginId] = useState('');
  const [hodPassword, setHodPassword] = useState('');
  const [showHodPass, setShowHodPass] = useState(false);
  const [hodRememberMe, setHodRememberMe] = useState(false);
  const [hodLoginLoading, setHodLoginLoading] = useState(false);
  const [hodLoginError, setHodLoginError] = useState('');

  // Admin Login State
  const [adminLoginId, setAdminLoginId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPass, setShowAdminPass] = useState(false);
  const [adminRememberMe, setAdminRememberMe] = useState(false);
  const [adminLoginLoading, setAdminLoginLoading] = useState(false);
  const [adminLoginError, setAdminLoginError] = useState('');

  // Modal Dialogs (used for Admin/HOD Forgot Password & Support)
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);

  // 60s countdown timer for Supabase Registration Email OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (regOtpCooldown > 0) {
      timer = setTimeout(() => {
        setRegOtpCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearTimeout(timer);
  }, [regOtpCooldown]);

  // 60s countdown timer for Supabase Forgot Password OTP resend
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (fpCooldown > 0) {
      timer = setTimeout(() => {
        setFpCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearTimeout(timer);
  }, [fpCooldown]);

  // Handle Student Login
  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentLoginError('');
    if (!studentEmail.trim() || !studentPassword) {
      setStudentLoginError('Please enter both student email and password.');
      return;
    }

    setStudentLoginLoading(true);
    try {
      const res = await fetch('/api/auth/student/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: studentEmail.trim(), password: studentPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStudentLoginError(data.error || 'Student authentication failed.');
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setStudentLoginError(err.message || 'Network error connecting to student portal.');
    } finally {
      setStudentLoginLoading(false);
    }
  };

  // Handle Student Registration (Precheck -> Supabase signUp Email OTP -> OTP Verification Screen)
  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regLoading) return;
    setRegError('');
    setStudentRegSuccessMsg('');

    if (!regName.trim() || !regUsn.trim() || !regEmail.trim() || !regPassword || !regConfirmPassword) {
      setRegError('All fields marked with * are mandatory.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(regEmail.trim())) {
      setRegError('Please provide a valid college email address.');
      return;
    }

    if (regUsn.trim().length < 5) {
      setRegError('USN must be at least 5 alphanumeric characters (e.g., 1JB25MC001).');
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegError('Passwords do not match. Please re-enter both password fields.');
      return;
    }

    if (regPassword.length < 8 || !/[A-Za-z]/.test(regPassword) || !/\d/.test(regPassword)) {
      setRegError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }

    setRegLoading(true);
    try {
      const cleanEmail = regEmail.trim().toLowerCase();
      const semNum = parseInt(regSemester, 10);
      const precheckRes = await fetch('/api/auth/register/precheck', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountType: 'STUDENT',
          fullName: regName.trim(),
          usn: regUsn.trim().toUpperCase(),
          email: cleanEmail,
          password: regPassword,
          confirmPassword: regConfirmPassword,
          departmentId: regDept,
          semester: semNum,
          specialization: semNum >= 3 ? regSpecialization : '',
        }),
      });
      const precheckData = await precheckRes.json();
      if (!precheckRes.ok) {
        setRegError(precheckData.error || 'Registration validation failed.');
        return;
      }

      const supabase = await resolveSupabaseAuthClient();
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: regPassword,
        options: {
          data: {
            full_name: regName.trim(),
            account_type: 'STUDENT',
          },
        },
      });

      if (signUpError) {
        setRegError(signUpError.message || 'Failed to register with Supabase Auth.');
        return;
      }

      if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
        setRegError('An account with this college email is already registered. Please sign in or use Forgot Password.');
        return;
      }

      const meta = {
        fullName: regName.trim(),
        usn: regUsn.trim().toUpperCase(),
        departmentId: regDept,
        semester: semNum,
        specialization: semNum >= 3 ? regSpecialization : '',
        phone: regPhone.trim(),
      };

      // Clear password inputs from component memory immediately after Supabase signUp
      setRegPassword('');
      setRegConfirmPassword('');

      if (signUpData?.session?.access_token) {
        const compRes = await fetch('/api/auth/register/complete', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: signUpData.session.access_token,
            accountType: 'STUDENT',
            ...meta,
          }),
        });
        const compData = await compRes.json();
        await supabase.auth.signOut().catch(() => {});
        if (!compRes.ok) {
          setRegError(compData.error || 'Institutional authorization failed.');
          return;
        }
        if (compData.activated && compData.user) {
          onLoginSuccess(compData.user);
          return;
        }
        setStudentRegSuccessMsg(compData.message);
        setStudentMode('login');
        return;
      }

      setRegPendingMeta(meta);
      setRegOtpRole('STUDENT');
      setRegOtpEmail(cleanEmail);
      setRegOtpCode('');
      setRegOtpError('');
      setRegOtpInfo(`A verification OTP has been sent to ${cleanEmail}. Enter it below to verify your email ownership.`);
      setRegOtpCooldown(precheckData.resendCooldownSeconds || 60);
      setStudentMode('verifyOtp');
    } catch (err: any) {
      setRegError(err.message || 'Network error submitting student registration.');
    } finally {
      setRegLoading(false);
    }
  };

  // Handle Faculty Registration (Precheck -> Supabase signUp Email OTP -> OTP Verification Screen)
  const handleFacultyRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (facRegLoading) return;
    setFacRegError('');
    setStudentRegSuccessMsg('');

    if (!facRegName.trim() || !facRegEmail.trim() || !facRegPassword || !facRegConfirmPassword) {
      setFacRegError('Full Name, College Email, Password, and Confirm Password are required.');
      return;
    }

    if (facRegPassword !== facRegConfirmPassword) {
      setFacRegError('Passwords do not match. Please verify both password entries.');
      return;
    }

    if (facRegPassword.length < 8 || !/[A-Za-z]/.test(facRegPassword) || !/\d/.test(facRegPassword)) {
      setFacRegError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }

    setFacRegLoading(true);
    try {
      const cleanEmail = facRegEmail.trim().toLowerCase();
      const precheckRes = await fetch('/api/auth/register/precheck', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountType: 'FACULTY',
          fullName: facRegName.trim(),
          employeeId: facRegEmpId.trim(),
          email: cleanEmail,
          password: facRegPassword,
          confirmPassword: facRegConfirmPassword,
        }),
      });
      const precheckData = await precheckRes.json();
      if (!precheckRes.ok) {
        setFacRegError(precheckData.error || 'Faculty registration validation failed.');
        return;
      }

      const supabase = await resolveSupabaseAuthClient();
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: facRegPassword,
        options: {
          data: {
            full_name: facRegName.trim(),
            account_type: 'FACULTY',
          },
        },
      });

      if (signUpError) {
        setFacRegError(signUpError.message || 'Failed to register with Supabase Auth.');
        return;
      }

      if (signUpData?.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
        setFacRegError('An account with this college email is already registered. Please sign in or use Forgot Password.');
        return;
      }

      const meta = {
        fullName: facRegName.trim(),
        employeeId: facRegEmpId.trim() || undefined,
        phone: facRegPhone.trim(),
      };

      setFacRegPassword('');
      setFacRegConfirmPassword('');

      if (signUpData?.session?.access_token) {
        const compRes = await fetch('/api/auth/register/complete', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: signUpData.session.access_token,
            accountType: 'FACULTY',
            ...meta,
          }),
        });
        const compData = await compRes.json();
        await supabase.auth.signOut().catch(() => {});
        if (!compRes.ok) {
          setFacRegError(compData.error || 'Faculty institutional verification failed.');
          return;
        }
        if (compData.activated && compData.user) {
          onLoginSuccess(compData.user);
          return;
        }
        setStudentRegSuccessMsg(compData.message);
        setFacultyMode('login');
        return;
      }

      setRegPendingMeta(meta);
      setRegOtpRole('FACULTY');
      setRegOtpEmail(cleanEmail);
      setRegOtpCode('');
      setRegOtpError('');
      setRegOtpInfo(`A verification OTP has been sent to ${cleanEmail}. Enter it below to verify your email ownership.`);
      setRegOtpCooldown(precheckData.resendCooldownSeconds || 60);
      setFacultyMode('verifyOtp');
    } catch (err: any) {
      setFacRegError(err.message || 'Network error submitting faculty registration.');
    } finally {
      setFacRegLoading(false);
    }
  };

  // Verify Registration OTP via Supabase Auth + Backend Institutional Check
  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regOtpLoading) return;
    setRegOtpError('');
    const token = regOtpCode.trim();
    if (!token || token.length < 6) {
      setRegOtpError('Please enter the verification OTP sent to your college email.');
      return;
    }

    setRegOtpLoading(true);
    try {
      const supabase = await resolveSupabaseAuthClient();
      const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
        email: regOtpEmail,
        token,
        type: 'signup',
      });

      if (verifyErr || !verifyData?.session?.access_token) {
        setRegOtpError(verifyErr?.message || 'Invalid or expired OTP. Please check the code or request a new OTP.');
        return;
      }

      const compRes = await fetch('/api/auth/register/complete', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accessToken: verifyData.session.access_token,
          accountType: regOtpRole,
          ...(regPendingMeta || { fullName: '' }),
        }),
      });
      const compData = await compRes.json();
      await supabase.auth.signOut().catch(() => {});

      if (!compRes.ok) {
        setRegOtpError(compData.error || 'Institutional authorization check failed.');
        return;
      }

      if (compData.activated && compData.user) {
        onLoginSuccess(compData.user);
        return;
      }

      setStudentRegSuccessMsg(
        compData.message ||
          'College email verified. Your account is pending Admin/HOD institutional approval before dashboard access is granted.'
      );
      setRegOtpCode('');
      setRegPendingMeta(null);
      if (regOtpRole === 'STUDENT') {
        setStudentMode('login');
      } else {
        setFacultyMode('login');
      }
    } catch (err: any) {
      setRegOtpError(err.message || 'Network error verifying email OTP.');
    } finally {
      setRegOtpLoading(false);
    }
  };

  // Resend Registration OTP via Supabase Auth
  const handleResendSignupOtp = async () => {
    if (regOtpCooldown > 0 || regOtpResendLoading || !regOtpEmail) return;
    setRegOtpError('');
    setRegOtpResendLoading(true);
    try {
      const supabase = await resolveSupabaseAuthClient();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: regOtpEmail,
      });
      if (error) {
        setRegOtpError(error.message || 'Failed to resend verification OTP.');
      } else {
        setRegOtpInfo(`A fresh verification OTP has been sent to ${regOtpEmail}.`);
        setRegOtpCooldown(60);
      }
    } catch (err: any) {
      setRegOtpError(err.message || 'Network error resending verification OTP.');
    } finally {
      setRegOtpResendLoading(false);
    }
  };

  // Forgot Password Step 1: Request Recovery OTP (Student, Faculty & HOD)
  const openForgotPasswordFlow = (role: 'student' | 'faculty' | 'hod') => {
    const prefillEmail =
      role === 'student'
        ? studentEmail.includes('@')
          ? studentEmail.trim().toLowerCase()
          : ''
        : role === 'faculty'
          ? facultyEmail.includes('@')
            ? facultyEmail.trim().toLowerCase()
            : ''
          : hodLoginId.includes('@')
            ? hodLoginId.trim().toLowerCase()
            : '';
    setFpEmail(prefillEmail);
    setFpOtpCode('');
    setFpRecoveryAccessToken('');
    setFpRecoveryRefreshToken('');
    setFpNewPassword('');
    setFpConfirmPassword('');
    setFpError('');
    setFpInfo('');
    setStudentRegSuccessMsg('');
    if (role === 'student') {
      setStudentLoginError('');
      setStudentMode('forgotEmail');
    } else if (role === 'faculty') {
      setFacultyLoginError('');
      setFacultyMode('forgotEmail');
    } else {
      setHodLoginError('');
      setHodMode('forgotEmail');
    }
  };

  const handleForgotPasswordRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpLoading) return;
    setFpError('');
    setFpInfo('');
    if (!fpEmail.trim()) {
      setFpError('Please enter your registered college email address.');
      return;
    }

    setFpLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/request', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fpEmail.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFpError(data.error || 'Unable to process recovery request.');
        if (data.remainingCooldownSeconds) {
          setFpCooldown(data.remainingCooldownSeconds);
        }
        return;
      }

      setFpInfo(
        data.message ||
          'If an eligible Student or Faculty account is registered with this college email, a 6-digit recovery OTP has been sent.'
      );
      setFpCooldown(data.resendCooldownSeconds || 60);
      setFpOtpCode('');
      if (activeRoleTab === 'student') {
        setStudentMode('forgotOtp');
      } else if (activeRoleTab === 'faculty') {
        setFacultyMode('forgotOtp');
      } else if (activeRoleTab === 'hod') {
        setHodMode('forgotOtp');
      }
    } catch (err: any) {
      setFpError(err.message || 'Network error requesting recovery OTP.');
    } finally {
      setFpLoading(false);
    }
  };

  const handleResendRecoveryOtp = async () => {
    if (fpCooldown > 0 || fpResendLoading || !fpEmail.trim()) return;
    setFpError('');
    setFpResendLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password/request', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fpEmail.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFpError(data.error || 'Failed to resend recovery OTP.');
        if (data.remainingCooldownSeconds) {
          setFpCooldown(data.remainingCooldownSeconds);
        }
      } else {
        setFpInfo(data.message);
        setFpCooldown(data.resendCooldownSeconds || 60);
      }
    } catch (err: any) {
      setFpError(err.message || 'Network error resending recovery OTP.');
    } finally {
      setFpResendLoading(false);
    }
  };

  // Forgot Password Step 2: Verify Recovery OTP via Supabase Auth
  const handleForgotPasswordVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpLoading) return;
    setFpError('');
    const token = fpOtpCode.trim();
    if (!token || token.length < 6) {
      setFpError('Please enter the recovery OTP sent to your college email.');
      return;
    }

    setFpLoading(true);
    try {
      const supabase = await resolveSupabaseAuthClient();
      const cleanFpEmail = fpEmail.trim().toLowerCase();

      // Primary: standard Supabase recovery OTP (from resetPasswordForEmail)
      let verifyResult = await supabase.auth.verifyOtp({
        email: cleanFpEmail,
        token,
        type: 'recovery',
      });

      // Fallback for pre-existing institutional accounts bootstrapped via signInWithOtp
      if (verifyResult.error || !verifyResult.data?.session?.access_token) {
        const emailOtpResult = await supabase.auth.verifyOtp({
          email: cleanFpEmail,
          token,
          type: 'email',
        });
        if (!emailOtpResult.error && emailOtpResult.data?.session?.access_token) {
          verifyResult = emailOtpResult;
        } else {
          const signupOtpResult = await supabase.auth.verifyOtp({
            email: cleanFpEmail,
            token,
            type: 'signup',
          });
          if (!signupOtpResult.error && signupOtpResult.data?.session?.access_token) {
            verifyResult = signupOtpResult;
          }
        }
      }

      const verifyData = verifyResult.data;
      const verifyErr = verifyResult.error;

      if (verifyErr || !verifyData?.session?.access_token) {
        setFpError(verifyErr?.message || 'Invalid or expired recovery OTP. Please verify and try again.');
        return;
      }

      setFpRecoveryAccessToken(verifyData.session.access_token);
      setFpRecoveryRefreshToken(verifyData.session.refresh_token || '');
      setFpOtpCode('');
      setFpInfo('Recovery OTP verified. Please set your new strong password.');
      if (activeRoleTab === 'student') {
        setStudentMode('forgotReset');
      } else if (activeRoleTab === 'faculty') {
        setFacultyMode('forgotReset');
      } else if (activeRoleTab === 'hod') {
        setHodMode('forgotReset');
      }
    } catch (err: any) {
      setFpError(err.message || 'Network error verifying recovery OTP.');
    } finally {
      setFpLoading(false);
    }
  };

  // Forgot Password Step 3: Set New Password via Supabase Auth + Complete Backend Invalidation
  const handleForgotPasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fpLoading) return;
    setFpError('');

    if (!fpNewPassword || !fpConfirmPassword) {
      setFpError('Please enter and confirm your new password.');
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setFpError('New password and confirmation do not match.');
      return;
    }
    if (fpNewPassword.length < 8 || !/[A-Za-z]/.test(fpNewPassword) || !/\d/.test(fpNewPassword)) {
      setFpError('Password must be at least 8 characters and include at least one letter and one number.');
      return;
    }

    setFpLoading(true);
    try {
      const supabase = await resolveSupabaseAuthClient();
      const { data: sessData } = await supabase.auth.getSession();
      if (!sessData?.session && fpRecoveryAccessToken && fpRecoveryRefreshToken) {
        await supabase.auth.setSession({
          access_token: fpRecoveryAccessToken,
          refresh_token: fpRecoveryRefreshToken,
        });
      }
      const { data: updateData, error: updateErr } = await supabase.auth.updateUser({
        password: fpNewPassword,
      });

      if (updateErr || !updateData?.user) {
        setFpError(updateErr?.message || 'Failed to update password in Supabase Auth.');
        return;
      }

      const tokenToSend = sessData?.session?.access_token || fpRecoveryAccessToken;
      const compRes = await fetch('/api/auth/forgot-password/complete', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: tokenToSend }),
      });
      const compData = await compRes.json();
      await supabase.auth.signOut().catch(() => {});

      if (!compRes.ok) {
        setFpError(compData.error || 'Failed to complete password recovery.');
        return;
      }

      setFpNewPassword('');
      setFpConfirmPassword('');
      setFpRecoveryAccessToken('');
      setFpRecoveryRefreshToken('');
      setFpOtpCode('');
      setFpInfo('');
      setStudentRegSuccessMsg(compData.message || 'Password updated successfully! You can now sign in.');
      if (activeRoleTab === 'student') {
        setStudentEmail(fpEmail.trim().toLowerCase());
        setStudentPassword('');
        setStudentMode('login');
      } else if (activeRoleTab === 'faculty') {
        setFacultyEmail(fpEmail.trim().toLowerCase());
        setFacultyPassword('');
        setFacultyMode('login');
      } else {
        setHodLoginId(fpEmail.trim().toLowerCase());
        setHodPassword('');
        setHodMode('login');
      }
    } catch (err: any) {
      setFpError(err.message || 'Network error updating password.');
    } finally {
      setFpLoading(false);
    }
  };

  // Handle Faculty Email & Password Login
  const handleFacultyPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFacultyLoginError('');
    if (!facultyEmail.trim() || !facultyPassword) {
      setFacultyLoginError('Please enter both faculty email/ID and password.');
      return;
    }

    setFacultyLoginLoading(true);
    try {
      const res = await fetch('/api/auth/staff/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: facultyEmail.trim(),
          password: facultyPassword,
          expectedRole: 'FACULTY',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFacultyLoginError(data.error || 'Faculty authentication failed.');
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setFacultyLoginError(err.message || 'Network error connecting to faculty portal.');
    } finally {
      setFacultyLoginLoading(false);
    }
  };

  // Handle HOD Login
  const handleHodLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setHodLoginError('');
    if (!hodLoginId.trim() || !hodPassword) {
      setHodLoginError('Please enter your HOD Login ID / Email and password.');
      return;
    }

    setHodLoginLoading(true);
    try {
      const res = await fetch('/api/auth/staff/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: hodLoginId.trim(),
          password: hodPassword,
          expectedRole: 'HOD',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setHodLoginError(data.error || 'HOD authentication failed.');
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setHodLoginError(err.message || 'Network error authenticating HOD portal.');
    } finally {
      setHodLoginLoading(false);
    }
  };

  // Handle Admin Login
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError('');
    if (!adminLoginId.trim() || !adminPassword) {
      setAdminLoginError('Please enter your Administrator Login ID / Email and password.');
      return;
    }

    setAdminLoginLoading(true);
    try {
      const res = await fetch('/api/auth/staff/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginId: adminLoginId.trim(),
          password: adminPassword,
          expectedRole: 'ADMIN',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAdminLoginError(data.error || 'Administrator authentication failed.');
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setAdminLoginError(err.message || 'Network error authenticating Administrator account.');
    } finally {
      setAdminLoginLoading(false);
    }
  };

  return (
    <div
      className={`min-h-screen w-full flex flex-col lg:flex-row overflow-x-hidden font-sans ${
        isObsidianTheme ? 'bg-[#0b0a09] text-[#e0dad2]' : 'bg-[#111317] text-[#e2e8f0]'
      }`}
    >
      {/* =========================================================================
          LEFT SECTION (APPROX 58% WIDTH): COLLEGE BRANDING & CAMPUS PANORAMA
      ========================================================================= */}
      <div
        className="w-full lg:w-[58%] min-h-[280px] sm:min-h-[360px] lg:min-h-screen relative flex items-center justify-center p-4 sm:p-10 lg:p-12 overflow-hidden bg-cover bg-center"
        style={{
          backgroundImage: `url('/assets/aistudio/Background-Image-1741805806262-Picsart-AiImageEnhancer_4f7e7d17.jpg')`,
        }}
      >
        {/* Subtle Dark Vignette & Transparent Overlay for High Legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/40 to-black/75 backdrop-brightness-90 pointer-events-none" />

        {/* Centered Translucent Glass-Style Information Panel (Matching Reference Proportions) */}
        <div className="relative z-10 max-w-lg w-full min-w-0 bg-[#141210]/75 backdrop-blur-md border border-[#42372d]/60 rounded-2xl p-5 sm:p-9 text-center shadow-2xl space-y-3.5 sm:space-y-4 animate-in fade-in duration-300">
          {/* Official College Logo */}
          <div className="inline-block bg-white/95 p-2.5 rounded-xl shadow-lg border border-amber-300/40">
            <img
              src="/assets/aistudio/image_57b78a07.png"
              alt="SJB Institute of Technology Logo"
              className="h-14 sm:h-16 w-auto object-contain mx-auto"
            />
          </div>

          {/* College Name */}
          <div className="space-y-0.5">
            <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-white font-serif break-words">
              SJB Institute of Technology
            </h1>
          </div>

          {/* System Name & Tagline */}
          <div className="pt-1 space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-mono font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PaperGenAI</span>
            </div>
            <h2 className="text-sm font-semibold text-slate-200">
              AI-Assisted Question Paper Generation System
            </h2>
          </div>

          {/* Welcome Message */}
          <p className="text-xs text-slate-300 leading-relaxed max-w-md mx-auto pt-1">
            Welcome to the official academic portal. Manage academic activities, syllabus, question banks and AI-assisted question paper generation in one place.
          </p>

          {/* Academic Accreditations */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-[10px] text-slate-400 font-mono">
            <span className="px-2.5 py-1 rounded bg-black/40 border border-white/10 text-slate-300">
              NAAC 'A+' Grade
            </span>
            <span className="px-2.5 py-1 rounded bg-black/40 border border-white/10 text-slate-300">
              NBA Accredited
            </span>
            <span className="px-2.5 py-1 rounded bg-black/40 border border-white/10 text-slate-300">
              VTU Autonomous
            </span>
            <span className="px-2.5 py-1 rounded bg-black/40 border border-white/10 text-slate-300">
              Bengaluru
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          RIGHT SECTION (APPROX 42% WIDTH): LOGIN PORTAL
      ========================================================================= */}
      <div
        className={`w-full lg:w-[42%] lg:min-h-screen min-w-0 flex flex-col justify-center items-center px-3 sm:px-8 py-10 lg:p-10 relative ${
          isObsidianTheme ? 'bg-[#0d0c0b]' : 'bg-[#121418]'
        }`}
      >
        {/* Top-Right Theme Control */}
        <div className="absolute top-3 right-3 sm:top-5 sm:right-5 flex items-center gap-2 z-20">
          <button
            type="button"
            onClick={() => setIsObsidianTheme((prev) => !prev)}
            className="p-2 rounded-lg bg-[#1a1715] hover:bg-[#27221e] text-[#a49d93] hover:text-white border border-[#382f27] transition-all cursor-pointer"
            title={isObsidianTheme ? 'Switch to Midnight Charcoal' : 'Switch to Deep Obsidian'}
          >
            {isObsidianTheme ? <Moon className="w-4 h-4 text-amber-300" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>
        </div>

        {/* Centered Login Card Matching Reference Screenshot */}
        <div
          className={`w-full max-w-[440px] min-w-0 rounded-2xl p-4 sm:p-8 space-y-5 sm:space-y-6 shadow-2xl transition-all ${
            isObsidianTheme
              ? 'bg-[#161413] border border-[#382f27] shadow-black/90'
              : 'bg-[#1a1d24] border border-[#353c48] shadow-black/70'
          }`}
        >
          {/* Card Heading */}
          <div className="text-center space-y-1">
            <h2 className="text-2xl font-bold tracking-tight text-white">
              {(activeRoleTab === 'student' && studentMode === 'register') ||
              (activeRoleTab === 'faculty' && facultyMode === 'register')
                ? activeRoleTab === 'faculty'
                  ? 'Faculty Registration'
                  : 'Student Registration'
                : (activeRoleTab === 'student' && studentMode === 'verifyOtp') ||
                    (activeRoleTab === 'faculty' && facultyMode === 'verifyOtp')
                  ? 'Verify College Email'
                  : (activeRoleTab === 'student' &&
                        (studentMode === 'forgotEmail' ||
                          studentMode === 'forgotOtp' ||
                          studentMode === 'forgotReset')) ||
                      (activeRoleTab === 'faculty' &&
                        (facultyMode === 'forgotEmail' ||
                          facultyMode === 'forgotOtp' ||
                          facultyMode === 'forgotReset')) ||
                      (activeRoleTab === 'hod' &&
                        (hodMode === 'forgotEmail' ||
                          hodMode === 'forgotOtp' ||
                          hodMode === 'forgotReset'))
                    ? 'Reset Password'
                    : 'Login Portal'}
            </h2>
            <p className="text-xs text-[#9d968d]">
              {(activeRoleTab === 'student' && studentMode === 'register') ||
              (activeRoleTab === 'faculty' && facultyMode === 'register')
                ? 'Enter your institutional details to verify your college email'
                : (activeRoleTab === 'student' && studentMode === 'verifyOtp') ||
                    (activeRoleTab === 'faculty' && facultyMode === 'verifyOtp')
                  ? 'Enter the email verification OTP sent by Supabase Auth'
                  : (activeRoleTab === 'student' &&
                        (studentMode === 'forgotEmail' ||
                          studentMode === 'forgotOtp' ||
                          studentMode === 'forgotReset')) ||
                      (activeRoleTab === 'faculty' &&
                        (facultyMode === 'forgotEmail' ||
                          facultyMode === 'forgotOtp' ||
                          facultyMode === 'forgotReset')) ||
                      (activeRoleTab === 'hod' &&
                        (hodMode === 'forgotEmail' ||
                          hodMode === 'forgotOtp' ||
                          hodMode === 'forgotReset'))
                    ? 'Recover access using your registered college email OTP'
                    : 'Select your role and enter your credentials'}
            </p>
          </div>

          {/* Role Selection Tabs (Student | Faculty | HOD | Admin) */}
          <HorizontalScrollNav
            activeKey={activeRoleTab}
            ariaLabel="Portal role selection"
            dark
            className="bg-[#0d0c0b] rounded-xl border border-[#2d2620] p-1 w-full max-w-full"
            trackClassName="gap-1"
          >
            <button
              type="button"
              onClick={() => {
                setActiveRoleTab('student');
                setStudentMode('login');
                setFpError('');
                setRegOtpError('');
              }}
              data-nav-active={activeRoleTab === 'student' ? 'true' : undefined}
              aria-selected={activeRoleTab === 'student'}
              className={`flex-1 min-w-[68px] shrink-0 whitespace-nowrap py-2 px-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-all text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset ${
                activeRoleTab === 'student'
                  ? 'bg-[#25211d] text-white border border-[#4d3f33] shadow-xs'
                  : 'text-[#8c857b] hover:text-[#ded7cc]'
              }`}
            >
              Student
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveRoleTab('faculty');
                setFacultyMode('login');
                setFpError('');
                setRegOtpError('');
                setStudentRegSuccessMsg('');
              }}
              data-nav-active={activeRoleTab === 'faculty' ? 'true' : undefined}
              aria-selected={activeRoleTab === 'faculty'}
              className={`flex-1 min-w-[68px] shrink-0 whitespace-nowrap py-2 px-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-all text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset ${
                activeRoleTab === 'faculty'
                  ? 'bg-[#25211d] text-white border border-[#4d3f33] shadow-xs'
                  : 'text-[#8c857b] hover:text-[#ded7cc]'
              }`}
            >
              Faculty
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveRoleTab('hod');
                setHodMode('login');
                setFpError('');
                setStudentRegSuccessMsg('');
              }}
              data-nav-active={activeRoleTab === 'hod' ? 'true' : undefined}
              aria-selected={activeRoleTab === 'hod'}
              className={`flex-1 min-w-[68px] shrink-0 whitespace-nowrap py-2 px-2 text-[11px] sm:text-xs font-semibold rounded-lg transition-all text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset ${
                activeRoleTab === 'hod'
                  ? 'bg-[#25211d] text-white border border-[#4d3f33] shadow-xs'
                  : 'text-[#8c857b] hover:text-[#ded7cc]'
              }`}
            >
              HOD
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveRoleTab('admin');
                setStudentRegSuccessMsg('');
              }}
              data-nav-active={activeRoleTab === 'admin' ? 'true' : undefined}
              aria-selected={activeRoleTab === 'admin'}
              className={`flex-1 min-w-[68px] shrink-0 whitespace-nowrap py-2 px-2 text-xs font-semibold rounded-lg transition-all text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-inset ${
                activeRoleTab === 'admin'
                  ? 'bg-[#25211d] text-white border border-[#4d3f33] shadow-xs'
                  : 'text-[#8c857b] hover:text-[#ded7cc]'
              }`}
            >
              Admin
            </button>
          </HorizontalScrollNav>

          {/* Success Notification */}
          {studentRegSuccessMsg && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-600/40 rounded-lg text-xs text-emerald-300 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{studentRegSuccessMsg}</span>
            </div>
          )}

          {/* =====================================================================
              FORM 1: STUDENT LOGIN
          ===================================================================== */}
          {activeRoleTab === 'student' && studentMode === 'login' && (
            <form onSubmit={handleStudentLogin} className="space-y-4">
              {studentLoginError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{studentLoginError}</span>
                </div>
              )}

              {/* Student Email / USN */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Student Email or USN
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="Enter your college email or USN"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showStudentPass ? 'text' : 'password'}
                    required
                    value={studentPassword}
                    onChange={(e) => setStudentPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowStudentPass(!showStudentPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showStudentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-[#9a9388] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studentRememberMe}
                    onChange={(e) => setStudentRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded bg-[#100f0e] border-[#382f27] text-amber-500 focus:ring-0"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => openForgotPasswordFlow('student')}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Light Login Button Matching Reference Screenshot */}
              <button
                type="submit"
                disabled={studentLoginLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {studentLoginLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>

              {/* Links Below Button Matching Reference Screenshot */}
              <div className="text-center space-y-1.5 pt-2 text-xs text-[#8c857b]">
                <div>
                  Forgot your password?{' '}
                  <button
                    type="button"
                    onClick={() => openForgotPasswordFlow('student')}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Reset it here
                  </button>
                </div>
                <div>
                  Having trouble?{' '}
                  <button
                    type="button"
                    onClick={() => setShowSupportModal(true)}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Contact support
                  </button>
                </div>
                <div className="pt-2 border-t border-[#26201b]">
                  Don't have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setStudentMode('register');
                      setStudentLoginError('');
                    }}
                    className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer"
                  >
                    Create Student Account
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* =====================================================================
              FORM 2: STUDENT REGISTRATION
          ===================================================================== */}
          {activeRoleTab === 'student' && studentMode === 'register' && (
            <form onSubmit={handleStudentRegister} className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
              {regError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{regError}</span>
                </div>
              )}

              {/* Full Name */}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Full Name <span className="text-amber-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Puneeth N"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              {/* USN */}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  University Seat Number (USN) <span className="text-amber-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={regUsn}
                  onChange={(e) => setRegUsn(e.target.value.toUpperCase())}
                  placeholder="e.g. 1JB25MC038"
                  className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 font-mono focus:outline-none focus:border-amber-500/70 uppercase"
                />
              </div>

              {/* Course & Department */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">Course</label>
                  <input
                    type="text"
                    disabled
                    value="MCA"
                    className="w-full bg-[#100f0e]/60 border border-[#2a241f] text-slate-400 text-xs rounded-lg px-3 py-2.5 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">Department</label>
                  <input
                    type="text"
                    disabled
                    value="MCA Department"
                    className="w-full bg-[#100f0e]/60 border border-[#2a241f] text-slate-400 text-xs rounded-lg px-3 py-2.5"
                  />
                </div>
              </div>

              {/* Semester & Specialization */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2 min-w-0">
                <div className="space-y-1 min-w-0">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Semester <span className="text-amber-500">*</span>
                  </label>
                  <select
                    value={regSemester}
                    onChange={(e) => setRegSemester(e.target.value)}
                    className="w-full max-w-full min-w-0 bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  >
                    <option value="1">Semester 1</option>
                    <option value="2">Semester 2</option>
                    <option value="3">Semester 3</option>
                    <option value="4">Semester 4</option>
                  </select>
                </div>

                <div className="space-y-1 min-w-0">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Specialization
                  </label>
                  <select
                    value={regSpecialization}
                    onChange={(e) => setRegSpecialization(e.target.value)}
                    disabled={parseInt(regSemester, 10) < 3}
                    className="w-full max-w-full min-w-0 bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70 disabled:opacity-50"
                  >
                    <option value="AI & ML">AI & Machine Learning</option>
                    <option value="Cyber Security">Cyber Security</option>
                    <option value="Full Stack">Full Stack Development</option>
                    <option value="Software Technology">Software Technology</option>
                  </select>
                </div>
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Email Address <span className="text-amber-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="student@yourcollege.edu.in"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
                <p className="text-[10px] text-[#8c857b]">
                  Official college email only (personal Gmail/Yahoo/Outlook rejected).
                </p>
              </div>

              {/* Phone */}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              {/* Password & Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Password <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type={showRegPass ? 'text' : 'password'}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 8 chars (letter + number)"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Confirm <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type={showRegPass ? 'text' : 'password'}
                    required
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end text-xs">
                <button
                  type="button"
                  onClick={() => setShowRegPass(!showRegPass)}
                  className="text-[#9e968c] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {showRegPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showRegPass ? 'Hide passwords' : 'Show passwords'}</span>
                </button>
              </div>

              {/* Light Submit Button */}
              <button
                type="submit"
                disabled={regLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {regLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Registering Account...</span>
                  </>
                ) : (
                  <span>Register as Student</span>
                )}
              </button>

              <div className="text-center pt-2 text-xs text-[#8c857b]">
                Already have a student account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setStudentMode('login');
                    setRegError('');
                  }}
                  className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              FORM 3: FACULTY LOGIN (SAME LAYOUT AS STUDENT LOGIN)
          ===================================================================== */}
          {activeRoleTab === 'faculty' && facultyMode === 'login' && (
            <form onSubmit={handleFacultyPasswordLogin} className="space-y-4">
              {facultyLoginError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{facultyLoginError}</span>
                </div>
              )}

              {/* Faculty Email / Employee ID */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Faculty Email or Employee ID
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={facultyEmail}
                    onChange={(e) => setFacultyEmail(e.target.value)}
                    placeholder="Enter your college email or employee ID"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showFacultyPass ? 'text' : 'password'}
                    required
                    value={facultyPassword}
                    onChange={(e) => setFacultyPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFacultyPass(!showFacultyPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showFacultyPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-[#9a9388] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={facultyRememberMe}
                    onChange={(e) => setFacultyRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded bg-[#100f0e] border-[#382f27] text-amber-500 focus:ring-0"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => openForgotPasswordFlow('faculty')}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Login Button */}
              <button
                type="submit"
                disabled={facultyLoginLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {facultyLoginLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>

              {/* Links Below Button Matching Student Login */}
              <div className="text-center space-y-1.5 pt-2 text-xs text-[#8c857b]">
                <div>
                  Forgot your password?{' '}
                  <button
                    type="button"
                    onClick={() => openForgotPasswordFlow('faculty')}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Reset it here
                  </button>
                </div>
                <div>
                  Having trouble?{' '}
                  <button
                    type="button"
                    onClick={() => setShowSupportModal(true)}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Contact support
                  </button>
                </div>
                <div className="pt-2 border-t border-[#26201b]">
                  New Faculty Member?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setFacultyMode('register');
                      setFacultyLoginError('');
                      setFacRegError('');
                      setStudentRegSuccessMsg('');
                    }}
                    className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer"
                  >
                    Register with College Email
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* =====================================================================
              FORM 3B: FACULTY REGISTRATION (COLLEGE EMAIL + SUPABASE OTP)
          ===================================================================== */}
          {activeRoleTab === 'faculty' && facultyMode === 'register' && (
            <form onSubmit={handleFacultyRegister} className="space-y-3.5 max-h-[460px] overflow-y-auto pr-1">
              {facRegError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{facRegError}</span>
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Full Name <span className="text-amber-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={facRegName}
                    onChange={(e) => setFacRegName(e.target.value)}
                    placeholder="e.g. Mr. Siva Rama Krishna"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Employee / Lecturer ID
                  </label>
                  <input
                    type="text"
                    value={facRegEmpId}
                    onChange={(e) => setFacRegEmpId(e.target.value)}
                    placeholder="e.g. 122401198"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 font-mono focus:outline-none focus:border-amber-500/70"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={facRegPhone}
                    onChange={(e) => setFacRegPhone(e.target.value)}
                    placeholder="+91 98450 11002"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  College Email Address <span className="text-amber-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={facRegEmail}
                    onChange={(e) => setFacRegEmail(e.target.value)}
                    placeholder="faculty@yourcollege.edu.in"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
                <p className="text-[10px] text-[#8c857b]">
                  Verified against Admin-authorized faculty records. Unapproved accounts remain pending.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Password <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type={showFacRegPass ? 'text' : 'password'}
                    required
                    value={facRegPassword}
                    onChange={(e) => setFacRegPassword(e.target.value)}
                    placeholder="Min 8 chars (letter + number)"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#c8c2b9]">
                    Confirm <span className="text-amber-500">*</span>
                  </label>
                  <input
                    type={showFacRegPass ? 'text' : 'password'}
                    required
                    value={facRegConfirmPassword}
                    onChange={(e) => setFacRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg px-3 py-2.5 focus:outline-none focus:border-amber-500/70"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end text-xs">
                <button
                  type="button"
                  onClick={() => setShowFacRegPass(!showFacRegPass)}
                  className="text-[#9e968c] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  {showFacRegPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showFacRegPass ? 'Hide passwords' : 'Show passwords'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={facRegLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {facRegLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Sending Verification OTP...</span>
                  </>
                ) : (
                  <span>Verify Email &amp; Register Faculty</span>
                )}
              </button>

              <div className="text-center pt-2 text-xs text-[#8c857b]">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setFacultyMode('login');
                    setFacRegError('');
                  }}
                  className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer"
                >
                  Back to Faculty OTP Login
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              SHARED SUPABASE REGISTRATION EMAIL OTP VERIFICATION SCREEN
          ===================================================================== */}
          {((activeRoleTab === 'student' && studentMode === 'verifyOtp') ||
            (activeRoleTab === 'faculty' && facultyMode === 'verifyOtp')) && (
            <form onSubmit={handleVerifySignupOtp} className="space-y-4">
              {regOtpError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{regOtpError}</span>
                </div>
              )}

              {regOtpInfo && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-600/40 rounded-lg text-xs text-emerald-300 flex items-start gap-2">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{regOtpInfo}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Email Verification OTP ({regOtpEmail})
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    maxLength={8}
                    value={regOtpCode}
                    onChange={(e) => setRegOtpCode(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Enter OTP from email"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-base rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] font-mono tracking-widest text-center transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#8c857b]">
                <button
                  type="button"
                  onClick={() => {
                    if (activeRoleTab === 'student') setStudentMode('register');
                    else setFacultyMode('register');
                    setRegOtpError('');
                  }}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Change Email
                </button>

                <div>
                  {regOtpCooldown > 0 ? (
                    <span className="font-mono text-amber-300">
                      Resend in {regOtpCooldown}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendSignupOtp}
                      disabled={regOtpResendLoading}
                      className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {regOtpResendLoading ? 'Sending...' : 'Resend OTP'}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={regOtpLoading || regOtpCode.trim().length < 6}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {regOtpLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Verifying Email...</span>
                  </>
                ) : (
                  <span>Verify Email &amp; Complete Registration</span>
                )}
              </button>
            </form>
          )}

          {/* =====================================================================
              SHARED FORGOT PASSWORD STEP 1: ENTER COLLEGE EMAIL (STUDENT, FACULTY & HOD)
          ===================================================================== */}
          {((activeRoleTab === 'student' && studentMode === 'forgotEmail') ||
            (activeRoleTab === 'faculty' && facultyMode === 'forgotEmail') ||
            (activeRoleTab === 'hod' && hodMode === 'forgotEmail')) && (
            <form onSubmit={handleForgotPasswordRequest} className="space-y-4">
              {fpError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{fpError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Registered College Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={fpEmail}
                    onChange={(e) => setFpEmail(e.target.value)}
                    placeholder="Enter your official college email"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                </div>
                <p className="text-[11px] text-[#8c857b]">
                  Password recovery is available for authorized Student, Faculty, and HOD college email accounts.
                </p>
              </div>

              <button
                type="submit"
                disabled={fpLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {fpLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Sending Recovery OTP...</span>
                  </>
                ) : (
                  <span>Send Recovery OTP</span>
                )}
              </button>

              <div className="text-center pt-1 text-xs text-[#8c857b]">
                <button
                  type="button"
                  onClick={() => {
                    setFpError('');
                    if (activeRoleTab === 'student') setStudentMode('login');
                    else if (activeRoleTab === 'faculty') setFacultyMode('login');
                    else setHodMode('login');
                  }}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Back to Login
                </button>
              </div>
            </form>
          )}

          {/* =====================================================================
              SHARED FORGOT PASSWORD STEP 2: VERIFY RECOVERY OTP
          ===================================================================== */}
          {((activeRoleTab === 'student' && studentMode === 'forgotOtp') ||
            (activeRoleTab === 'faculty' && facultyMode === 'forgotOtp') ||
            (activeRoleTab === 'hod' && hodMode === 'forgotOtp')) && (
            <form onSubmit={handleForgotPasswordVerifyOtp} className="space-y-4">
              {fpError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{fpError}</span>
                </div>
              )}

              {fpInfo && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-600/40 rounded-lg text-xs text-emerald-300 flex items-start gap-2">
                  <Mail className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{fpInfo}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Enter Recovery OTP
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={fpOtpCode}
                    onChange={(e) => setFpOtpCode(e.target.value.replace(/\s+/g, ''))}
                    placeholder="Enter OTP from email"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-base rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] font-mono tracking-widest text-center transition-all"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-[#8c857b]">
                <button
                  type="button"
                  onClick={() => {
                    setFpError('');
                    if (activeRoleTab === 'student') setStudentMode('forgotEmail');
                    else if (activeRoleTab === 'faculty') setFacultyMode('forgotEmail');
                    else setHodMode('forgotEmail');
                  }}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Change Email
                </button>

                <div>
                  {fpCooldown > 0 ? (
                    <span className="font-mono text-amber-300">
                      Resend in {fpCooldown}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendRecoveryOtp}
                      disabled={fpResendLoading}
                      className="text-[#4b8ce8] hover:underline font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {fpResendLoading ? 'Sending...' : 'Resend OTP'}
                    </button>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={fpLoading || fpOtpCode.trim().length < 6}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {fpLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Verifying Recovery OTP...</span>
                  </>
                ) : (
                  <span>Verify OTP</span>
                )}
              </button>
            </form>
          )}

          {/* =====================================================================
              SHARED FORGOT PASSWORD STEP 3: SET NEW PASSWORD
          ===================================================================== */}
          {((activeRoleTab === 'student' && studentMode === 'forgotReset') ||
            (activeRoleTab === 'faculty' && facultyMode === 'forgotReset') ||
            (activeRoleTab === 'hod' && hodMode === 'forgotReset')) && (
            <form onSubmit={handleForgotPasswordUpdate} className="space-y-4">
              {fpError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{fpError}</span>
                </div>
              )}

              {fpInfo && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-600/40 rounded-lg text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{fpInfo}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showFpNewPass ? 'text' : 'password'}
                    required
                    value={fpNewPassword}
                    onChange={(e) => setFpNewPassword(e.target.value)}
                    placeholder="Min 8 chars (letter + number)"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFpNewPass(!showFpNewPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showFpNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showFpConfirmPass ? 'text' : 'password'}
                    required
                    value={fpConfirmPassword}
                    onChange={(e) => setFpConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70"
                  />
                  <button
                    type="button"
                    onClick={() => setShowFpConfirmPass(!showFpConfirmPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showFpConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={fpLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {fpLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </form>
          )}

          {/* =====================================================================
              FORM 4: HOD LOGIN (LOGIN ID / EMAIL & PASSWORD)
          ===================================================================== */}
          {activeRoleTab === 'hod' && hodMode === 'login' && (
            <form onSubmit={handleHodLogin} className="space-y-4">
              {hodLoginError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{hodLoginError}</span>
                </div>
              )}

              {/* HOD Email / Login ID */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  HOD Login ID / Official Email
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={hodLoginId}
                    onChange={(e) => setHodLoginId(e.target.value)}
                    placeholder="Enter HOD login ID or email"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showHodPass ? 'text' : 'password'}
                    required
                    value={hodPassword}
                    onChange={(e) => setHodPassword(e.target.value)}
                    placeholder="Enter HOD account password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowHodPass(!showHodPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showHodPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-[#9a9388] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hodRememberMe}
                    onChange={(e) => setHodRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded bg-[#100f0e] border-[#382f27] text-amber-500 focus:ring-0"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => openForgotPasswordFlow('hod')}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Light Login Button */}
              <button
                type="submit"
                disabled={hodLoginLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {hodLoginLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Authenticating HOD...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>

              {/* Links Below Button */}
              <div className="text-center space-y-1.5 pt-2 text-xs text-[#8c857b]">
                <div>
                  Forgot your password?{' '}
                  <button
                    type="button"
                    onClick={() => openForgotPasswordFlow('hod')}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Reset it here
                  </button>
                </div>
                <div>
                  Having trouble?{' '}
                  <button
                    type="button"
                    onClick={() => setShowSupportModal(true)}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Contact support
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* =====================================================================
              FORM 5: ADMIN LOGIN (LOGIN ID / EMAIL & PASSWORD)
          ===================================================================== */}
          {activeRoleTab === 'admin' && (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              {adminLoginError && (
                <div className="p-3 bg-rose-950/60 border border-rose-600/40 rounded-lg text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{adminLoginError}</span>
                </div>
              )}

              {/* Admin Email / Login ID */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Admin Login ID / Email
                </label>
                <div className="relative">
                  <Shield className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={adminLoginId}
                    onChange={(e) => setAdminLoginId(e.target.value)}
                    placeholder="Enter administrator login ID or email"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-4 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#c8c2b9]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7d756c] absolute left-3.5 top-3.5" />
                  <input
                    type={showAdminPass ? 'text' : 'password'}
                    required
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full bg-[#100f0e] border border-[#302a24] text-white text-xs rounded-lg pl-10 pr-10 py-3 focus:outline-none focus:border-amber-500/70 focus:ring-1 focus:ring-amber-500/40 placeholder-[#5e574f] transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPass(!showAdminPass)}
                    className="absolute right-3.5 top-3.5 text-[#8a8176] hover:text-[#e0d8cb] cursor-pointer"
                  >
                    {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Remember Me & Forgot Password */}
              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-2 text-[#9a9388] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adminRememberMe}
                    onChange={(e) => setAdminRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded bg-[#100f0e] border-[#382f27] text-amber-500 focus:ring-0"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowForgotModal(true)}
                  className="text-[#4b8ce8] hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Light Login Button */}
              <button
                type="submit"
                disabled={adminLoginLoading}
                className="w-full bg-[#e8e4df] hover:bg-white text-[#121110] font-bold text-xs py-3 rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer mt-2 disabled:opacity-50"
              >
                {adminLoginLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#121110]" />
                    <span>Authenticating Admin...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>

              {/* Links Below Button */}
              <div className="text-center space-y-1.5 pt-2 text-xs text-[#8c857b]">
                <div>
                  Forgot your password?{' '}
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Reset it here
                  </button>
                </div>
                <div>
                  Having trouble?{' '}
                  <button
                    type="button"
                    onClick={() => setShowSupportModal(true)}
                    className="text-[#4b8ce8] hover:underline cursor-pointer"
                  >
                    Contact support
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* =========================================================================
          MODAL 1: FORGOT PASSWORD MODAL
      ========================================================================= */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#171513] border border-[#3d3227] rounded-2xl max-w-md w-full p-4 sm:p-6 text-white space-y-4 shadow-2xl animate-in fade-in max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#2e261f] pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>Password Reset Assistance</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              In accordance with institutional security guidelines for SJBIT Autonomous Academic Portals, password resets must be verified through the department examination coordinator:
            </p>
            <div className="p-3 bg-[#0d0c0b] rounded-lg border border-[#2a231d] text-xs font-mono space-y-1 text-slate-300">
              <div><strong>HOD / Department Office:</strong> Contact Department HOD</div>
              <div><strong>Admin (Dr. Puttaraju):</strong> admin@college.edu</div>
              <div><strong>Academic Examination Cell:</strong> Administrative Block, 2nd Floor</div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="w-full sm:w-auto px-4 py-2 bg-[#e8e4df] hover:bg-white text-slate-900 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL 2: CONTACT SUPPORT MODAL
      ========================================================================= */}
      {showSupportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#171513] border border-[#3d3227] rounded-2xl max-w-md w-full p-4 sm:p-6 text-white space-y-4 shadow-2xl animate-in fade-in max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#2e261f] pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#4b8ce8]" />
                <span>Academic Portal Technical Support</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              For assistance with student USN enrollment, lecturer OTP generation, or question paper system permissions, contact the IT & Examination division:
            </p>
            <div className="p-3 bg-[#0d0c0b] rounded-lg border border-[#2a231d] text-xs space-y-1.5 text-slate-300">
              <div className="flex items-start gap-2">
                <Mail className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="font-mono break-all">support@sjbit.edu.in / itcell@sjbit.edu.in</span>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span className="font-mono">+91 80 2861 2445 / Ext 201</span>
              </div>
              <div className="flex items-start gap-2">
                <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>SJB Institute of Technology, Kengeri, Bengaluru - 560060</span>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShowSupportModal(false)}
                className="w-full sm:w-auto px-4 py-2 bg-[#e8e4df] hover:bg-white text-slate-900 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
