from fastapi import HTTPException
from get_db_connection import get_db_connection
from db_errors import db_error_message

def release_slot(
        reservation_id: int,
        room_availability_id: int
    ):

    conn = get_db_connection()
    cursor = conn.cursor(as_dict=True)

    try:
        cursor.execute("exec procReleaseSlot %s, %s", (reservation_id, room_availability_id))
        conn.commit()
        return {"status_message": "room availability removed from reservation successfully."}
    except Exception as e:
        conn.rollback()
        # 400 tells the UI the slot was NOT released (not held by this reservation, or reservation no longer pending)
        raise HTTPException(status_code=400, detail=db_error_message(e))
    finally:
        cursor.close()
        conn.close()
