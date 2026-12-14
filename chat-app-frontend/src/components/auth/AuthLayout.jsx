
function AuthLayout({ subtitle, children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#17162d] flex items-center justify-center px-4 py-10">

      {/* Background decorations */}
      <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-[#ffb77e]/15 blur-2xl" />
      <div className="absolute -bottom-24 -right-20 w-80 h-80 rounded-full bg-[#ffb77e]/15 blur-2xl" />

      <div className="absolute top-16 right-[12%] w-12 h-12 rounded-2xl border-2 border-[#ffb77e]/40 rotate-12" />
      <div className="absolute bottom-20 left-[10%] w-8 h-8 rounded-full border-2 border-white/20" />

      {/* Main card */}
      <div
        className="relative z-10 bg-[#fffdf9] rounded-[28px] shadow-2xl shadow-black/20 border border-white/20"
        style={{
          width: "100%",
          maxWidth: "460px",
          padding: "36px",
          boxSizing: "border-box"
        }}
      >
        <div style={{ marginBottom: "28px" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-2xl bg-[#17162d] flex items-center justify-center rotate-[-6deg]">
              <span className="text-[#ffb77e] text-xl font-black">T</span>
            </div>

            <h1 className="text-2xl font-black tracking-tight text-[#17162d]">
              Talk<span className="text-[#f29b60]">Hub</span>
            </h1>
          </div>

          {subtitle && (
            <p className="text-sm text-[#777487]">
              {subtitle}
            </p>
          )}
        </div>

        {children}

        <div className="mt-8 flex justify-center">
          <div className="w-12 h-1 rounded-full bg-[#ffb77e]" />
        </div>
      </div>
    </div>
  );
}

export default AuthLayout;
