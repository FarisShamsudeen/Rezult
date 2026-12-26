import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/auth.service';
import { useBackendReady } from '../hooks/useBackendReady';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { ConfirmModal } from '../components/modals/ConfirmModal';
import { PENDING_JOIN_KEY } from './JoinAssessment';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const signupSchema = z.object({
  name: z.string().trim().min(1, 'Full Name is required'),
  email: z.string().trim().min(1, 'Email is required').email('Please enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').regex(/^\S+$/, 'Password cannot contain spaces'),
  confirmPassword: z.string().min(1, 'Please confirm your password')
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type SignupFormInputs = z.infer<typeof signupSchema>;

export function Signup() {
  const [searchParams] = useSearchParams();
  const queryRedirect = searchParams.get('redirect');
  const [pendingJoinRedirect, setPendingJoinRedirect] = useState<string | null>(() => {
    const candidateRedirect = queryRedirect || sessionStorage.getItem(PENDING_JOIN_KEY);
    return candidateRedirect && candidateRedirect.startsWith('/join/') ? candidateRedirect : null;
  });
  const [activeTab, setActiveTab] = useState<'candidate' | 'rezulter'>('candidate');
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [rezulterWarningAction, setRezulterWarningAction] = useState<{ type: 'form'; data: SignupFormInputs } | { type: 'google' } | null>(null);
  const { backendReady, retryCheck } = useBackendReady();
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    if (queryRedirect && queryRedirect.startsWith('/join/')) {
      sessionStorage.setItem(PENDING_JOIN_KEY, queryRedirect);
      setPendingJoinRedirect(queryRedirect);
    }
  }, [queryRedirect]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormInputs>({
    resolver: zodResolver(signupSchema),
  });

  useEffect(() => {
    document.title = 'Rezult - Register Now';
  }, []);

  const executeRegister = async (data: SignupFormInputs, role: 'candidate' | 'rezulter', joinRedirect: string | null) => {
    setError('');
    setIsLoading(true);

    try {
      await authService.register({
        name: data.name,
        email: data.email,
        password: data.password,
        role
      });
      navigate(`/${role}/verify-otp`, {
        state: {
          email: data.email,
          purpose: 'registration',
          redirect: role === 'candidate' ? joinRedirect : null,
        }
      });
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: SignupFormInputs) => {
    if (!backendReady) return;
    if (activeTab === 'rezulter' && pendingJoinRedirect) {
      setRezulterWarningAction({ type: 'form', data });
      return;
    }
    await executeRegister(data, activeTab, pendingJoinRedirect);
  };

  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        setError('');
        setIsLoading(true);
        const role = activeTabRef.current;
        const response = await authService.googleAuth({
          role,
          credential: tokenResponse.access_token
        });
        const redirectTarget = role === 'candidate' ? pendingJoinRedirect : null;
        if (role !== 'candidate') {
          sessionStorage.removeItem(PENDING_JOIN_KEY);
        }
        login(response.data.user, response.data.token);
        navigate(redirectTarget || '/', { replace: true });
      } catch (err: any) {
        setError(err.response?.data?.error || 'Google Sign Up failed');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    },
    onError: (errorResponse) => {
      console.error('Google OAuth Error:', errorResponse);
      setError('Google Sign Up was blocked or cancelled. If using Brave, try lowering Shields for localhost.');
      setIsLoading(false);
    },
  });

  const handleGoogleClick = () => {
    if (!backendReady) return;
    if (activeTab === 'rezulter' && pendingJoinRedirect) {
      setRezulterWarningAction({ type: 'google' });
      return;
    }
    handleGoogleLogin();
  };

  const handleConfirmRezulterSignup = async () => {
    const pendingAction = rezulterWarningAction;
    setRezulterWarningAction(null);
    sessionStorage.removeItem(PENDING_JOIN_KEY);
    setPendingJoinRedirect(null);
    if (!pendingAction) return;
    if (pendingAction.type === 'form') {
      await executeRegister(pendingAction.data, 'rezulter', null);
    } else {
      handleGoogleLogin();
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4 lg:p-8">
      
      {/* Outer App Container with Glowing Gradient Border */}
      <div className="w-full max-w-[1400px] min-h-[calc(100dvh-2rem)] md:h-[90vh] md:min-h-[650px] rounded-[28px] sm:rounded-[42px] p-[2px] bg-gradient-to-r from-[#00FF87] via-[#00F2FE] to-[#0072FF] shadow-[0_0_40px_rgba(0,242,254,0.15)] relative">
        
        {/* Inner Black Container */}
        <div className="w-full h-full bg-[#050505] rounded-[26px] sm:rounded-[40px] flex flex-col md:flex-row relative overflow-hidden">
          
          {/* Left Side - Isolated Gradient Hero Card */}
          <div className="hidden md:flex flex-1 p-5 lg:p-8">
            <div className="w-full h-full bg-hero-gradient rounded-[30px] p-10 lg:p-14 flex flex-col justify-end relative z-0 overflow-hidden shadow-2xl">
              <div className="relative z-10 max-w-xl mb-6">
                <h1 className="text-white font-orbitron font-bold text-5xl lg:text-7xl leading-[1.05] tracking-tight mb-6 uppercase">
                  WE <br />
                  ASSESS FROM<br />
                  ANYWHERE.
                </h1>
                <p className="text-white/90 text-lg lg:text-[1.15rem] leading-[1.6] max-w-[700px] font-medium tracking-wide">
                  Allowing everybody interested in a borderless evaluation system. Create, manage, and analyze MCQs, One-Word, and Descriptive answer questions from any device, anywhere.
                </p>
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent pointer-events-none" />
            </div>
          </div>

          {/* Right Side - Signup Form */}
          <div className="w-full md:w-[460px] lg:w-[550px] p-5 sm:p-8 lg:p-12 flex flex-col items-center relative shrink-0 overflow-y-auto custom-scrollbar">
            
            <div className="w-full max-w-[420px] flex flex-col items-center my-auto py-4"> 

              {/* Title */}
              <h2 className="text-3xl font-orbitron lg:text-4xl font-bold text-center mb-6 tracking-[0.15em] uppercase bg-clip-text text-transparent bg-gradient-to-r from-[#00FF87] to-[#00F2FE]">
                REGISTER
              </h2>

              {pendingJoinRedirect && (
                <div className="w-full mb-6 px-4 py-2.5 rounded-2xl bg-[#00EBD5]/10 border border-[#00EBD5]/30 text-[#00EBD5] text-xs font-medium text-center">
                  Sign up or sign in as a <strong>Candidate</strong> to join your assessment automatically.
                </div>
              )}

              {/* Form Section */}
              <div className="relative w-full">
                
                {/* Tabs */}
                <div className="flex items-end gap-3 mb-[-2px] relative z-20 px-8">
                  {(['candidate', 'rezulter'] as const).map((tab) => {
                    const isActive = activeTab === tab;
                    return (
                      <div key={tab} className="relative z-20">
                        {isActive ? (
                          <div className="relative px-6 py-3 cursor-default">
                            <span className="relative z-20 font-medium text-sm text-white capitalize">{tab}</span>
                            
                            <motion.div 
                              layoutId="signupActiveTabBg" 
                              className="absolute inset-0 bg-gradient-to-r from-[#00FF87] via-[#00F2FE] to-[#0072FF] rounded-t-[16px] z-10 p-[2px] pb-0"
                            >
                              <div className="w-full h-full bg-[#050505] rounded-t-[14px] relative">
                                {/* Smooth Left Corner */}
                                <div className="absolute left-[-20px] bottom-0 w-[20px] h-[20px] bg-transparent overflow-hidden">
                                   <div className="absolute top-[-20px] right-[0px] w-[40px] h-[40px] rounded-full border-[2px] border-[#00FF87] shadow-[10px_10px_0_10px_#050505]" />
                                </div>
                                
                                {/* Smooth Right Corner */}
                                <div className="absolute right-[-20px] bottom-0 w-[20px] h-[20px] bg-transparent overflow-hidden">
                                   <div className="absolute top-[-20px] left-[0px] w-[40px] h-[40px] rounded-full border-[2px] border-[#00F2FE] shadow-[-10px_10px_0_10px_#050505]" />
                                </div>
                              </div>
                            </motion.div>
                          </div>
                        ) : (
                          <button 
                            type="button"
                            onClick={() => setActiveTab(tab)}
                            className="bg-[#102428] text-gray-400 hover:text-white px-5 py-1.5 rounded-full text-sm font-medium mb-2 transition-colors z-30 capitalize relative"
                          >
                            {tab}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Form Box */}
                <motion.div 
                  layout
                  className="bg-gradient-to-r from-[#00FF87] via-[#00F2FE] to-[#0072FF] p-[2px] relative z-10 shadow-[0_0_40px_rgba(0,242,254,0.15)] rounded-[24px]"
                >
                  <div className="bg-[#050505] p-6 lg:p-8 rounded-[22px] w-full h-full relative z-10">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <form onSubmit={handleSubmit(onSubmit)}>
                          <AnimatePresence>
                            {error && (
                              <motion.div 
                                initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                                animate={{ opacity: 1, height: 'auto', marginBottom: 16 }}
                                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                                className="text-red-500 text-sm text-center bg-red-500/10 py-2 px-4 rounded-lg border border-red-500/20"
                              >
                                {error}
                              </motion.div>
                            )}
                          </AnimatePresence>
                          
                        {/* Full Name Field */}
                        <div className="mb-5">
                          <label className="block text-white text-sm mb-2 font-medium">
                            Full Name
                          </label>
                          <input 
                            type="text" 
                            {...register('name')}
                            className={`w-full bg-black border ${errors.name ? 'border-red-500 focus:border-red-500' : 'border-[#00F2FE]/40 focus:border-[#00FF87]'} rounded-full px-5 py-3 text-white outline-none transition-colors text-sm`}
                          />
                          <AnimatePresence>
                            {errors.name && (
                              <motion.p
                                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                className="text-red-500 text-xs ml-4"
                              >
                                {errors.name.message}
                              </motion.p>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Email Field */}
                        <div className="mb-5">
                          <label className="block text-white text-sm mb-2 font-medium">
                            Email
                          </label>
                          <input 
                            type="email" 
                            {...register('email')}
                            className={`w-full bg-black border ${errors.email ? 'border-red-500 focus:border-red-500' : 'border-[#00F2FE]/40 focus:border-[#00FF87]'} rounded-full px-5 py-3 text-white outline-none transition-colors text-sm`}
                          />
                          <AnimatePresence>
                            {errors.email && (
                              <motion.p
                                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                className="text-red-500 text-xs ml-4"
                              >
                                {errors.email.message}
                              </motion.p>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Password Field */}
                        <div className="mb-5">
                          <label className="block text-white text-sm mb-2 font-medium">
                            Enter Password
                          </label>
                          <input 
                            type="password" 
                            {...register('password')}
                            className={`w-full bg-black border ${errors.password ? 'border-red-500 focus:border-red-500' : 'border-[#00F2FE]/40 focus:border-[#00FF87]'} rounded-full px-5 py-3 text-white outline-none transition-colors text-sm`}
                          />
                          <AnimatePresence>
                            {errors.password && (
                              <motion.p
                                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                className="text-red-500 text-xs ml-4"
                              >
                                {errors.password.message}
                              </motion.p>
                            )}
                          </AnimatePresence>
                        </div>

                        {/* Confirm Password Field */}
                        <div className="mb-6">
                          <label className="block text-white text-sm mb-2 font-medium">
                            Confirm Password
                          </label>
                          <input 
                            type="password" 
                            {...register('confirmPassword')}
                            className={`w-full bg-black border ${errors.confirmPassword ? 'border-red-500 focus:border-red-500' : 'border-[#00F2FE]/40 focus:border-[#00FF87]'} rounded-full px-5 py-3 text-white outline-none transition-colors text-sm`}
                          />
                          <AnimatePresence>
                            {errors.confirmPassword && (
                              <motion.p
                                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                animate={{ opacity: 1, height: 'auto', marginTop: 8 }}
                                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                className="text-red-500 text-xs ml-4"
                              >
                                {errors.confirmPassword.message}
                              </motion.p>
                            )}
                          </AnimatePresence>
                        </div>

                        {!backendReady && (
                          <div className="mb-4 flex items-center justify-between gap-2 rounded-full bg-amber-500/10 border border-amber-500/30 px-4 py-2 text-xs font-medium text-amber-300">
                            <span className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                              Connecting to backend server...
                            </span>
                            <button
                              type="button"
                              onClick={() => retryCheck()}
                              className="text-[#00F2FE] hover:underline font-bold"
                            >
                              Retry
                            </button>
                          </div>
                        )}

                        {/* Sign Up Button */}
                        <button type="submit" disabled={isLoading || !backendReady} className="relative w-full py-3 rounded-full border border-[#00F2FE]/40 hover:border-transparent overflow-hidden group transition-all shadow-[0_0_15px_rgba(0,242,254,0.1)] hover:shadow-[0_0_25px_rgba(0,242,254,0.3)] disabled:opacity-50 disabled:cursor-not-allowed">
                          <div className="absolute inset-0 bg-gradient-to-r from-[#003B30] to-[#001829] transition-opacity duration-300 group-hover:opacity-0" />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#00FF87] via-[#00F2FE] to-[#0072FF] opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                          <span className="relative z-10 text-white font-medium group-hover:font-semibold text-base transition-all">
                            {!backendReady ? 'Connecting...' : isLoading ? 'Loading...' : 'Sign up'}
                          </span>
                        </button>
                        </form>

                        {/* Google Sign Up */}
                        <div className="mt-5 flex justify-center">
                          <button
                            onClick={handleGoogleClick}
                            disabled={isLoading || !backendReady}
                            type="button"
                            className="flex items-center gap-3 text-[#00F2FE] hover:text-[#00FF87] text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" />
                            Sign Up with Google
                          </button>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>
              </div>

              {/* Sign In Link */}
              <div className="mt-8 text-center">
                <span className="text-white/60 text-sm">Already have an account ? </span>
                <Link
                  to={pendingJoinRedirect ? `/login?redirect=${encodeURIComponent(pendingJoinRedirect)}` : '/login'}
                  className="text-[#00FF87] hover:text-[#00F2FE] text-sm font-bold transition-colors"
                >
                  Sign In
                </Link>
              </div>

            </div>
          </div>

        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(rezulterWarningAction)}
        onClose={() => {
          setRezulterWarningAction(null);
          setActiveTab('candidate');
        }}
        onConfirm={handleConfirmRezulterSignup}
        title="Candidate Account Required"
        message="This assessment link will not open unless you sign up as a Candidate. If you continue as a Rezulter, you won't be redirected to the exam."
        cancelLabel="Switch to Candidate"
        confirmLabel="Continue as Rezulter"
        variant="danger"
      />
    </div>
  );
}
