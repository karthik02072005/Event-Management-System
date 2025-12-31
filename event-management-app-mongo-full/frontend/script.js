const API = "http://localhost:3000/api";
let token = null, role = null, username = null;
let editEventId = null;

function el(id){ return document.getElementById(id); }
function show(elm){ elm.classList.remove("hidden"); }
function hide(elm){ elm.classList.add("hidden"); }
function showMsg(id, txt, ok=true){ const d = el(id); d.textContent = txt; d.style.color = ok ? "green" : "red"; setTimeout(()=> d.textContent = "", 3000); }

async function register(username, password, roleType, msgId){
  try{
    const res = await fetch(API + "/register", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ username, password, role: roleType }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || JSON.stringify(j));
    showMsg(msgId, "Registered. Now login.", true);
  }catch(e){ showMsg(msgId, e.message || "Error", false); }
}

async function login(usernameIn, passwordIn, msgId){
  try{
    const res = await fetch(API + "/login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ username: usernameIn, password: passwordIn }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || JSON.stringify(j));
    token = j.token; role = j.role; username = j.username;
    localStorage.setItem("auth", JSON.stringify({ token, role, username }));
    showMain();
  }catch(e){ showMsg(msgId, e.message || "Error", false); }
}

async function saveEvent(){
  const payload = { title: el("evTitle").value.trim(), date: el("evDate").value, location: el("evLocation").value.trim(), description: el("evDesc").value.trim() };
  if (!payload.title || !payload.date || !payload.location) return showMsg("adminOpsMsg", "Fill title/date/location", false);
  try{
    let res;
    if (editEventId){
      res = await fetch(API + "/events/" + editEventId, { method:"PUT", headers:{"Content-Type":"application/json", "Authorization":"Bearer "+token}, body: JSON.stringify(payload) });
    } else {
      res = await fetch(API + "/events", { method:"POST", headers:{"Content-Type":"application/json", "Authorization":"Bearer "+token}, body: JSON.stringify(payload) });
    }
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || JSON.stringify(j));
    el("evTitle").value = ""; el("evDate").value = ""; el("evLocation").value=""; el("evDesc").value="";
    editEventId = null;
    loadEvents();
    showMsg("adminOpsMsg", "Saved", true);
  }catch(e){ showMsg("adminOpsMsg", e.message || "Error", false); }
}

async function loadEvents(){
  try{
    const res = await fetch(API + "/events");
    const events = await res.json();
    const container = el("eventsList"); container.innerHTML = "";
    if (!Array.isArray(events) || events.length === 0) { container.innerHTML = "<p>No events</p>"; return; }
    events.sort((a,b)=> new Date(a.date) - new Date(b.date));
    events.forEach(ev=>{
      const div = document.createElement("div"); div.className="event";
      div.innerHTML = `<h4>${ev.title}</h4><p>${new Date(ev.date).toLocaleDateString()} - ${ev.location}</p><p>${ev.description||""}</p>`;
      const controls = document.createElement("div"); controls.className="controls";
      const regBtn = document.createElement("button"); regBtn.textContent = "Register";
      regBtn.addEventListener("click", ()=> registerForEvent(ev._id));
      controls.appendChild(regBtn);
      if (role === "admin"){
        const editBtn = document.createElement("button"); editBtn.textContent="Edit";
        editBtn.addEventListener("click", ()=> { editEventId = ev._id; el("evTitle").value = ev.title; el("evDate").value = ev.date.split("T")[0] || ev.date; el("evLocation").value=ev.location; el("evDesc").value=ev.description||""; });
        const delBtn = document.createElement("button"); delBtn.textContent="Delete";
        delBtn.addEventListener("click", ()=> deleteEvent(ev._id));
        controls.appendChild(editBtn); controls.appendChild(delBtn);
        const rc = document.createElement("small"); rc.textContent = "Registrations: " + (ev.registrations ? ev.registrations.length : 0);
        div.appendChild(rc);
      }
      div.appendChild(controls);
      container.appendChild(div);
    });
  }catch(e){ console.error(e); container.innerHTML = "<p>Error loading events</p>"; }
}

async function deleteEvent(id){
  if (!confirm("Delete?")) return;
  try{
    const res = await fetch(API + "/events/" + id, { method:"DELETE", headers:{"Authorization":"Bearer "+token} });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || JSON.stringify(j));
    loadEvents();
  }catch(e){ alert(e.message || "Error"); }
}

async function registerForEvent(id){
  if (!token) return alert("Login required");
  try{
    const res = await fetch(API + "/events/" + id + "/register", { method:"POST", headers:{"Authorization":"Bearer "+token} });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error || JSON.stringify(j));
    alert("Booked and receipt created. Open My Bookings.");
    loadBookings();
  }catch(e){ alert(e.message || "Error"); }
}

async function loadBookings(){
  if (!token) return;
  try{
    const res = await fetch(API + "/bookings", { headers:{"Authorization":"Bearer "+token} });
    const bookings = await res.json();
    const elb = el("bookingsList"); elb.innerHTML = "";
    if (!Array.isArray(bookings) || bookings.length===0) { elb.innerHTML = "<p>No bookings</p>"; return; }
    bookings.forEach(b=>{
      const d = document.createElement("div"); d.className="event";
      d.innerHTML = `<p>Booking ID: ${b._id}</p><p>Event ID: ${b.eventId}</p><p>Booked at: ${new Date(b.bookedAt).toLocaleString()}</p>`;
      const a = document.createElement("button"); a.textContent = "Download Receipt";
      a.addEventListener("click", ()=> downloadReceipt(b));
      d.appendChild(a);
      elb.appendChild(d);
    });
  }catch(e){ console.error(e); }
}

function downloadReceipt(booking){
  const content = `Receipt ID: ${booking._id}\nUser: ${booking.username}\nEvent ID: ${booking.eventId}\nBooked At: ${new Date(booking.bookedAt).toLocaleString()}\n`;
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `receipt_${booking._id}.txt`; a.click();
}

async function searchVenues(){
  const city = el("searchCity").value.trim();
  if (!city) return alert("Enter city");
  try{
    const res = await fetch(API + "/search?city=" + encodeURIComponent(city));
    const arr = await res.json();
    const container = el("venues"); container.innerHTML = "";
    if (!Array.isArray(arr) || arr.length===0) { container.innerHTML = "<p>No venues</p>"; return; }
    arr.forEach(v=>{
      const d = document.createElement("div"); d.className="event";
      d.innerHTML = `<h4>${v.name}</h4><p>${v.city} - ${v.address}</p>`;
      container.appendChild(d);
    });
  }catch(e){ console.error(e); }
}

function showMain(){
  hide(el("authSection")); show(el("mainSection"));
  el("who").textContent = username; el("roleDisplay").textContent = role;
  if (role === "admin") show(el("adminControls")); else hide(el("adminControls"));
  loadEvents(); loadBookings();
}

document.getElementById("adminRegisterBtn").addEventListener("click", ()=> register(document.getElementById("adminRegUser").value.trim(), document.getElementById("adminRegPass").value, "admin", "adminMsg"));
document.getElementById("userRegisterBtn").addEventListener("click", ()=> register(document.getElementById("userRegUser").value.trim(), document.getElementById("userRegPass").value, "user", "userMsg"));
document.getElementById("adminLoginBtn").addEventListener("click", ()=> login(document.getElementById("adminLoginUser").value.trim(), document.getElementById("adminLoginPass").value, "adminMsg"));
document.getElementById("userLoginBtn").addEventListener("click", ()=> login(document.getElementById("userLoginUser").value.trim(), document.getElementById("userLoginPass").value, "userMsg"));
document.getElementById("logoutBtn").addEventListener("click", ()=> { token=null; role=null; username=null; localStorage.removeItem("auth"); hide(el("mainSection")); show(el("authSection")); });
document.getElementById("saveEventBtn").addEventListener("click", saveEvent);
document.getElementById("searchBtn").addEventListener("click", searchVenues);

// Restore session
(function(){
  const s = localStorage.getItem("auth");
  if (s){ try{ const a = JSON.parse(s); token=a.token; role=a.role; username=a.username; showMain(); }catch(e){ } }
})();
