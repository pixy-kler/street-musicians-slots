"use client";
import { useEffect, useState } from "react";
import { CalendarView } from "react-calendar-next";
import "react-calendar-next/styles.css";

const NAME_COLORS = [
  "#e57373", "#64b5f6", "#81c784", "#ffb74d",
  "#ba68c8", "#4dd0e1", "#f06292", "#aed581",
];

function colorForName(name) {
  if (!name) return null;
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return NAME_COLORS[Math.abs(hash) % NAME_COLORS.length];
}

export default function SlotGrid() {
  const [slots, setSlots] = useState([]);
  const [modal, setModal] = useState(null);
  const [nameInput, setNameInput] = useState("");

  const loadSlots = () => {
    fetch("/api/slots")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setSlots(data);
          console.log(`[Slots] загружено ${data.length} слотов`);
        } else {
          console.warn("[Slots] API вернул не массив:", data);
          setSlots([]);
        }
      })
      .catch((err) => {
        console.error("[Slots] ошибка загрузки:", err);
        setSlots([]);
      });
  };

  useEffect(() => {
    loadSlots();
  }, []);

  const items = slots.map((slot) => ({
    id: slot.id,
    title: slot.booked_by ? `Занят: ${slot.booked_by}` : "Свободен",
    start: new Date(slot.start_time),
    end: new Date(slot.end_time),
    color: slot.booked_by ? colorForName(slot.booked_by) : undefined,
  }));

  const openModalForSlot = (slot) => {
    if (!slot) return;
    const mode = slot.booked_by ? "cancel" : "book";
    console.log("openModalForSlot:", mode, "slot.id:", slot.id);
    setModal({ slot, mode });
    setNameInput("");
  };

  // Клик по существующему слоту (item)
  const handleItemClick = (item) => {
    console.log("onItemClick:", item);
    const slot = slots.find((s) => s.id === item.id);
    openModalForSlot(slot);
  };

  // Клик по пустой ячейке (резервный вариант)
  const handleSlotClick = (payload) => {
    console.log("onSlotClick:", payload);
    const start = payload?.start;
    if (!start) return;

    const startMin = Math.floor(new Date(start).getTime() / 60000);
    const slot = slots.find(
      (s) => Math.floor(new Date(s.start_time).getTime() / 60000) === startMin
    );
    openModalForSlot(slot);
  };

  const closeModal = () => {
    setModal(null);
    setNameInput("");
  };

  const submitModal = async (e) => {
    e.preventDefault();
    if (!modal || !nameInput.trim()) return;

    const { slot, mode } = modal;

    if (mode === "book") {
      const res = await fetch("/api/slots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot_id: slot.id, name: nameInput.trim() }),
      });

      if (res.status === 409) {
        alert("Слот уже занят");
      } else if (res.ok) {
        loadSlots();
        closeModal();
      } else {
        alert("Ошибка бронирования");
      }
    } else {
      const res = await fetch("/api/slots", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot_id: slot.id, name: nameInput.trim() }),
      });

      if (res.status === 403) {
        alert("Нет прав на отмену: имя не совпадает");
      } else if (res.ok) {
        loadSlots();
        closeModal();
      } else {
        alert("Ошибка отмены");
      }
    }
  };

  return (
    <div style={{ height: "600px", position: "relative" }}>
      <CalendarView
        items={items}
        defaultView="week"
        slotMinutes={30}
        dayStartHour={0}
        dayEndHour={24}
        onSlotClick={handleSlotClick}
        onItemClick={handleItemClick}
        renderItem={({ item }) => (
          <div style={{
            background: item.color || "#e0e0e0",
            color: "#fff",
            padding: "2px 6px",
            borderRadius: "4px",
            fontSize: "11px",
            overflow: "hidden",
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
            pointerEvents: "none",
          }}>
            {item.title}
          </div>
        )}
      />

      {modal && (
        <div style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 99999,
        }}>
          <form
            onSubmit={submitModal}
            style={{
              background: "#fff",
              padding: "24px",
              borderRadius: "8px",
              minWidth: "300px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0 }}>
              {modal.mode === "book"
                ? "Забронировать слот"
                : `Отменить бронь (${modal.slot.booked_by})`}
            </h3>
            <p style={{ margin: 0, fontSize: "14px", color: "#555" }}>
              {new Date(modal.slot.start_time).toLocaleString()} —{" "}
              {new Date(modal.slot.end_time).toLocaleTimeString()}
            </p>
            <input
              type="text"
              placeholder="Введите имя"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              autoFocus
              style={{
                padding: "8px",
                fontSize: "16px",
                border: "1px solid #ccc",
                borderRadius: "4px",
              }}
            />
            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={closeModal}
                style={{ padding: "8px 16px" }}
              >
                Отмена
              </button>
              <button
                type="submit"
                style={{
                  padding: "8px 16px",
                  background: "#1976d2",
                  color: "#fff",
                  border: "none",
                  borderRadius: "4px",
                }}
              >
                {modal.mode === "book" ? "Занять" : "Отменить бронь"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}