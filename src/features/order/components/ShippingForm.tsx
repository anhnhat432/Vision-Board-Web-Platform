export interface ShippingFormValue {
  fullName: string;
  email: string;
  phone: string;
  shippingAddress: string;
  goalId: string | null;
  goalTitle: string;
}

export interface ShippingFormProps {
  value: ShippingFormValue;
  onChange: (next: ShippingFormValue) => void;
  errors?: Partial<Record<keyof ShippingFormValue, string>>;
  goalOptions?: Array<{ id: string; title: string }>;
}

const fieldClass =
  "h-12 w-full rounded-control border border-app-line bg-app-surface px-4 text-[15px] text-app-ink outline-none transition placeholder:text-app-ink-muted focus:border-app-accent focus:ring-2 focus:ring-app-accent/25";
const labelClass = "mb-1.5 block text-[14px] font-semibold text-app-ink";

export function ShippingForm({ value, onChange, errors, goalOptions = [] }: ShippingFormProps) {
  function set<K extends keyof ShippingFormValue>(key: K, v: ShippingFormValue[K]) {
    onChange({ ...value, [key]: v });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="order-fullname">
            Họ và tên
          </label>
          <input
            id="order-fullname"
            type="text"
            autoComplete="name"
            placeholder="Nguyễn Minh Anh"
            aria-invalid={Boolean(errors?.fullName)}
            className={fieldClass}
            value={value.fullName}
            onChange={(e) => set("fullName", e.target.value)}
          />
          {errors?.fullName ? <p className="mt-1.5 text-[13px] text-app-status-error">{errors.fullName}</p> : null}
        </div>

        <div>
          <label className={labelClass} htmlFor="order-phone">
            Số điện thoại
          </label>
          <input
            id="order-phone"
            type="tel"
            autoComplete="tel"
            placeholder="09xx xxx xxx"
            aria-invalid={Boolean(errors?.phone)}
            className={fieldClass}
            value={value.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
          {errors?.phone ? <p className="mt-1.5 text-[13px] text-app-status-error">{errors.phone}</p> : null}
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="order-email">
          Email
        </label>
        <input
          id="order-email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          aria-invalid={Boolean(errors?.email)}
          className={fieldClass}
          value={value.email}
          onChange={(e) => set("email", e.target.value)}
        />
        {errors?.email ? <p className="mt-1.5 text-[13px] text-app-status-error">{errors.email}</p> : null}
      </div>

      <div>
        <label className={labelClass} htmlFor="order-address">
          Địa chỉ giao hàng
        </label>
        <input
          id="order-address"
          type="text"
          autoComplete="street-address"
          placeholder="Số nhà, đường, phường, tỉnh"
          aria-invalid={Boolean(errors?.shippingAddress)}
          className={fieldClass}
          value={value.shippingAddress}
          onChange={(e) => set("shippingAddress", e.target.value)}
        />
        {errors?.shippingAddress ? (
          <p className="mt-1.5 text-[13px] text-app-status-error">{errors.shippingAddress}</p>
        ) : null}
      </div>

      {goalOptions.length > 0 ? (
        <div>
          <label className={labelClass} htmlFor="order-goal">
            Gắn với mục tiêu <span className="font-normal text-app-ink-muted">(không bắt buộc)</span>
          </label>
          <select
            id="order-goal"
            className={fieldClass}
            value={value.goalId ?? ""}
            onChange={(e) => {
              const id = e.target.value || null;
              const goal = goalOptions.find((g) => g.id === id);
              onChange({ ...value, goalId: id, goalTitle: goal?.title ?? "" });
            }}
          >
            <option value="">— Không gắn —</option>
            {goalOptions.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );
}
