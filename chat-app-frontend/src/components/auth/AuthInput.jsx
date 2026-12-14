
function AuthInput({ label, type = "text", placeholder, value, onChange }) {
  return (
    <div className="mb-5">
      <label className="block text-sm font-semibold text-[#25243b] mb-2">
        {label}
      </label>

      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full rounded-2xl border border-[#e8e1d8] bg-white px-4 py-3.5 text-sm text-[#25243b] placeholder:text-[#aaa6a0] outline-none transition-all duration-200 focus:border-[#f2a36c] focus:ring-4 focus:ring-[#ffb77e]/20"
      />
    </div>
  );
}

export default AuthInput;
