const api = {
  categories: "/api/categories",
  appointments: "/api/appointments"
};

const statusOptions = [
  ["pending", "待确认"],
  ["scheduled", "已预约"],
  ["assigned", "已派单"],
  ["completed", "已完成"],
  ["cancelled", "已取消"]
];

const bookingForm = document.querySelector("#bookingForm");
const categorySelect = document.querySelector("#categorySelect");
const appointmentList = document.querySelector("#appointmentList");
const statusFilter = document.querySelector("#statusFilter");
const keywordInput = document.querySelector("#keywordInput");
const startDateInput = document.querySelector("#startDateInput");
const endDateInput = document.querySelector("#endDateInput");
const clearFiltersBtn = document.querySelector("#clearFiltersBtn");
const formMessage = document.querySelector("#formMessage");
const summaryTotal = document.querySelector("#summaryTotal");

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const result = await response.json();
  if (!response.ok) {
    const details = Array.isArray(result.details) ? result.details.join("；") : "";
    throw new Error(details || result.message || "请求失败");
  }
  return result.data;
}

async function loadCategories() {
  const categories = await request(api.categories);
  categorySelect.innerHTML = categories
    .map(category => `<option value="${category.id}">${category.name} - ${category.description}</option>`)
    .join("");
}

function getAppointmentUrl() {
  const params = new URLSearchParams();
  params.set("status", statusFilter.value);
  if (keywordInput.value.trim()) {
    params.set("keyword", keywordInput.value.trim());
  }
  if (startDateInput.value) {
    params.set("startDate", startDateInput.value);
  }
  if (endDateInput.value) {
    params.set("endDate", endDateInput.value);
  }
  return `${api.appointments}?${params.toString()}`;
}

async function loadAppointments() {
  const appointments = await request(getAppointmentUrl());
  summaryTotal.textContent = `${appointments.length} 单`;

  if (appointments.length === 0) {
    appointmentList.innerHTML = '<div class="empty">暂无符合条件的预约单</div>';
    return;
  }

  appointmentList.innerHTML = appointments.map(renderAppointment).join("");
}

function renderAppointment(item) {
  const statusClass = item.status === "pending" || item.status === "completed" || item.status === "cancelled"
    ? item.status
    : "";
  const amount = Number(item.estimatedAmount || 0);

  return `
    <article class="appointment-card" data-id="${item.id}">
      <div class="card-top">
        <div>
          <h3>${item.customerName} · ${item.categoryName}</h3>
          <p>${item.itemDescription}</p>
        </div>
        <span class="badge ${statusClass}">${item.statusName}</span>
      </div>
      <div class="meta">
        <p><strong>联系信息</strong>${item.phone}<br>${item.address}</p>
        <p><strong>预约时间</strong>${item.preferredDate}<br>${item.preferredTime}</p>
        <p><strong>处理信息</strong>${item.recyclerName || "未派单"}<br>估价 ${amount.toFixed(2)} 元</p>
      </div>
      <div class="card-actions">
        <select data-role="status">
          ${statusOptions.map(([value, label]) => `<option value="${value}" ${item.status === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
        <input data-role="recyclerName" value="${item.recyclerName || ""}" placeholder="回收师傅">
        <input data-role="estimatedAmount" type="number" min="0" step="1" value="${amount}" placeholder="估价">
        <button type="button" data-role="save">保存</button>
      </div>
      ${item.note ? `<p class="message">${item.note}</p>` : ""}
    </article>
  `;
}

function showFormMessage(text, isError = false) {
  formMessage.textContent = text;
  formMessage.classList.toggle("error", isError);
}

bookingForm.addEventListener("submit", async event => {
  event.preventDefault();
  showFormMessage("正在提交...");

  const payload = Object.fromEntries(new FormData(bookingForm).entries());
  try {
    await request(api.appointments, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    bookingForm.reset();
    showFormMessage("预约已提交，平台会尽快确认。");
    await loadAppointments();
  } catch (error) {
    showFormMessage(error.message, true);
  }
});

appointmentList.addEventListener("click", async event => {
  const button = event.target.closest('[data-role="save"]');
  if (!button) {
    return;
  }

  const card = button.closest(".appointment-card");
  const id = card.dataset.id;
  const payload = {
    status: card.querySelector('[data-role="status"]').value,
    recyclerName: card.querySelector('[data-role="recyclerName"]').value,
    estimatedAmount: card.querySelector('[data-role="estimatedAmount"]').value
  };

  button.disabled = true;
  button.textContent = "保存中";

  try {
    await request(`${api.appointments}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    await loadAppointments();
  } catch (error) {
    alert(error.message);
  } finally {
    button.disabled = false;
    button.textContent = "保存";
  }
});

function clearFilters() {
  statusFilter.value = "all";
  keywordInput.value = "";
  startDateInput.value = "";
  endDateInput.value = "";
  loadAppointments();
}

statusFilter.addEventListener("change", loadAppointments);
keywordInput.addEventListener("input", () => {
  window.clearTimeout(keywordInput.searchTimer);
  keywordInput.searchTimer = window.setTimeout(loadAppointments, 250);
});
startDateInput.addEventListener("change", loadAppointments);
endDateInput.addEventListener("change", loadAppointments);
clearFiltersBtn.addEventListener("click", clearFilters);

async function bootstrap() {
  const today = new Date().toISOString().slice(0, 10);
  bookingForm.elements.preferredDate.min = today;
  bookingForm.elements.preferredDate.value = today;
  await loadCategories();
  await loadAppointments();
}

bootstrap().catch(error => {
  appointmentList.innerHTML = `<div class="empty">${error.message}</div>`;
});
