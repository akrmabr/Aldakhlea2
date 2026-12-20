package com.akrmabr.housing

import android.content.Context
import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "records", primaryKeys = ["store", "id"])
data class HousingRecord(
    val store: String,
    val id: String,
    val payload: String,
    val updatedAt: Long = System.currentTimeMillis(),
    val deleted: Boolean = false
)

@Entity(tableName = "sync_outbox", primaryKeys = ["store", "recordId"])
data class PendingChange(
    val store: String,
    val recordId: String,
    val payload: String,
    val operation: String,
    val changedAt: Long = System.currentTimeMillis()
)

@Dao
interface HousingDao {
    @Query("SELECT * FROM records WHERE store = :store AND deleted = 0 ORDER BY updatedAt DESC")
    fun observe(store: String): Flow<List<HousingRecord>>

    @Query("SELECT * FROM records WHERE deleted = 0 ORDER BY store, updatedAt DESC")
    suspend fun allRecords(): List<HousingRecord>

    @Query("SELECT COUNT(*) FROM records WHERE store = :store AND deleted = 0")
    fun count(store: String): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun put(record: HousingRecord)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putAll(records: List<HousingRecord>)

    @Query("UPDATE records SET deleted = 1, updatedAt = :now WHERE store = :store AND id = :id")
    suspend fun markDeleted(store: String, id: String, now: Long = System.currentTimeMillis())

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueue(change: PendingChange)

    @Query("SELECT * FROM sync_outbox ORDER BY changedAt")
    suspend fun pending(): List<PendingChange>
}

@Database(entities = [HousingRecord::class, PendingChange::class], version = 1, exportSchema = true)
abstract class HousingDatabase : RoomDatabase() {
    abstract fun dao(): HousingDao
    companion object {
        @Volatile private var INSTANCE: HousingDatabase? = null
        fun get(context: Context): HousingDatabase = INSTANCE ?: synchronized(this) {
            INSTANCE ?: Room.databaseBuilder(context.applicationContext, HousingDatabase::class.java, "housing_native.db").build().also { INSTANCE = it }
        }
    }
}
