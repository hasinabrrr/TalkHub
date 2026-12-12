
function AuthInput({ label, type = "text", placeholder, value, onChange }) {
  return (
    <div className="mb-4">
      <label className="block text-sm font-medium text-[#252641] mb-1.5">
        {label}
      </label>

      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full rounded-xl border border-[#e8e4fa] bg-[#f8f7fd] px-3.5 py-2.5 text-sm text-[#252641] placeholder:text-slate-400 focus:border-[#7563e8] focus:outline-none focus:ring-2 focus:ring-[#7563e8]/20 transition"
      />
    </div>
  );
}

export default AuthInput;
