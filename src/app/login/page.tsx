
export default function Home() {
  return <div className="w-screen h-screen flex justify-center items-center">
    <form
      action={"/api/login"}
      method="post"
      className="rounded-2xl border border-solid border-neutral-700 max-w-140 w-full p-8 flex items-center flex-col gap-4 bg-neutral-900"
      style={{ boxShadow: "0 0 100px 5px #0085ff" }}>
      <img src={`${process.env.ND_HOST}/app/assets/android-icon-192x192-D_ka5daf.png`} alt="" className="w-24" />
      <h1 className="text-3xl font-bold text-[#accbfa]">Login</h1>
      <InputField label="Username" id="username" type="text" />
      <InputField label="Password" id="password" type="password" />
      <input type="submit" value="Login" className="flex items-center justify-center gap-1 font-medium outline-offset-2 transition-colors focus-visible:outline-2 cursor-pointer rounded-full w-full px-8 py-2.5 text-lg outline-primary bg-[#accbfa] text-black not-disabled:hover:bg-primary/80 mt-6" />
    </form >
  </div>
}
function InputField({ label, id, type }: { label: string, id: string, type: "text" | "password" }) {
  return <div className="w-full">
    <div>
      <label htmlFor={"input-" + id}>{label}</label>
      <span className="text-red-600">*</span>
    </div>
    <div className={`
      bg-gray-100 dark:bg-gray-800
      ring-1 ring-gray-200 dark:ring-neutral-700
      transition outline-none flex w-full items-center rounded-lg
    `}>
      <input
        aria-labelledby={"input-" + id}
        id={id}
        required={true}
        aria-required={true}
        aria-disabled={false}
        aria-aria={false}
        name={id}
        type={type}
        autoComplete="none"
        className="bg-transparent transition outline-none w-full flex-1 py-2.5 text-sm ps-4 pe-4 rounded-lg"
      />
    </div>
  </div>
}