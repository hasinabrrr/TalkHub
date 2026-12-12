
function AuthLayout({ subtitle, children }) {
  return (
    <div className="min-h-screen bg-[#f7f6ff] flex items-center justify-center p-4">
      <div style={{ padding: "40px" }} className="w-full max-w-md bg-white rounded-2xl shadow-[0_12px_35px_rgba(101,69,232,0.10)] border border-[#e8e4fa]">
        <div className="mb-5">
          <h1 className="text-xl font-bold text-[#7563e8]">
            TalkHub
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-500 mt-1">
              {subtitle}
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export default AuthLayout;
