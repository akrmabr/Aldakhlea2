@file:OptIn(ExperimentalMaterial3Api::class)

package com.akrmabr.housing

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

private data class Module(val key: String, val title: String, val description: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)
private val modules = listOf(
    Module("students","إدارة الطلاب","ملفات الطلاب والبيانات الجامعية",Icons.Default.School),
    Module("buildings","المباني والغرف والأسرة","تعريف المباني والغرف والطاقة الاستيعابية",Icons.Default.Apartment),
    Module("rooms","الغرف","تفاصيل الغرف داخل المباني",Icons.Default.HomeWork),
    Module("beds","الأسرة","الأسرة والطاقة الاستيعابية",Icons.Default.Bed),
    Module("allocations","التسكين والنقل والإخلاء","إدارة أماكن الإقامة وحركة الطلاب",Icons.Default.Bed),
    Module("invoices","الفواتير والحسابات","الرسوم والمستحقات المالية",Icons.Default.Receipt),
    Module("payments","المدفوعات والإيصالات","تسجيل الدفعات ومتابعة التحصيل",Icons.Default.Payments),
    Module("expenses","المصروفات","المصروفات التشغيلية",Icons.Default.AccountBalanceWallet),
    Module("employees","الموظفون والعاملون","العاملون ومجموعات وجداول الدوام",Icons.Default.Groups),
    Module("workgroups","مجموعات العمل","تنظيم فرق العمل",Icons.Default.Group),
    Module("maintenance","الصيانة","بلاغات ومتابعة أعمال الصيانة",Icons.Default.Build),
    Module("product_requests","طلبات المنتجات","طلبات واحتياجات السكن",Icons.Default.Inventory2),
    Module("violations","المخالفات","تسجيل ومتابعة المخالفات",Icons.Default.Gavel),
    Module("visitors","الزيارات","سجل الزوار والزيارات",Icons.Default.Badge),
    Module("users","المستخدمون والصلاحيات","إدارة حسابات النظام",Icons.Default.ManageAccounts),
    Module("reports","التقارير والإحصائيات","ملخصات وتقارير تشغيلية",Icons.Default.Analytics),
    Module("settings","الإعدادات والنسخ الاحتياطي","هوية المؤسسة والنسخ الاحتياطي والمزامنة",Icons.Default.Settings)
)
private val dataStores = listOf("students","buildings","rooms","beds","allocations","invoices","payments","expenses","maintenance","violations","visitors","users","employees","workgroups","product_requests","audit","settings")

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dao = HousingDatabase.get(this).dao()
        setContent { CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { MaterialTheme(colorScheme = lightColorScheme(primary = androidx.compose.ui.graphics.Color(0xFF126B58))) { HousingApp(dao) } } }
    }
}

@Composable
private fun HousingApp(dao: HousingDao) {
    var selected by remember { mutableStateOf<Module?>(null) }
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val prefs = remember { context.getSharedPreferences("housing_brand", 0) }
    var facility by remember { mutableStateOf(prefs.getString("facility", "اسم المؤسسة") ?: "اسم المؤسسة") }
    var facilityInput by remember { mutableStateOf("") }
    var backupBusy by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf(false) }
    var recordId by remember { mutableStateOf("") }
    var recordJson by remember { mutableStateOf("{}") }
    var editError by remember { mutableStateOf("") }

    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        if (uri != null) scope.launch {
            backupBusy = true
            try {
                val all = dao.allRecords()
                val root = JSONObject().put("app", "student-housing-manager").put("version", 6)
                    .put("app_version", "1.0.0-native").put("exported_at", System.currentTimeMillis().toString())
                dataStores.forEach { store ->
                    val array = JSONArray()
                    all.filter { it.store == store }.forEach { record ->
                        try { array.put(JSONObject(record.payload)) } catch (_: Exception) { }
                    }
                    root.put(store, array)
                }
                context.contentResolver.openOutputStream(uri)?.bufferedWriter(Charsets.UTF_8)?.use { it.write(root.toString(2)) }
                    ?: throw IllegalStateException("تعذر فتح ملف النسخة الاحتياطية")
                Toast.makeText(context, "تم تصدير النسخة الاحتياطية", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(context, "فشل التصدير: ${e.message}", Toast.LENGTH_LONG).show()
            } finally { backupBusy = false }
        }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) scope.launch {
            backupBusy = true
            try {
                val raw = context.contentResolver.openInputStream(uri)?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }
                    ?: throw IllegalStateException("تعذر قراءة الملف")
                val root = JSONObject(raw)
                if (root.optString("app") != "student-housing-manager") throw IllegalArgumentException("ملف غير متوافق مع نظام إدارة السكن")
                val incoming = mutableListOf<HousingRecord>()
                dataStores.forEach { store ->
                    val array = root.optJSONArray(store) ?: JSONArray()
                    for (i in 0 until array.length()) {
                        val row = array.optJSONObject(i) ?: continue
                        val id = row.optString("id")
                        if (id.isNotBlank() && id != "null") incoming.add(HousingRecord(store, id, row.toString()))
                    }
                }
                if (incoming.isEmpty()) throw IllegalArgumentException("لم يتم العثور على سجلات قابلة للاستيراد")
                // Merge only: existing rows not present in the file are never deleted.
                dao.putAll(incoming)
                Toast.makeText(context, "اكتمل الاستيراد والدمج: ${incoming.size} سجل", Toast.LENGTH_LONG).show()
            } catch (e: Exception) {
                Toast.makeText(context, "تعذر الاستيراد: ${e.message}", Toast.LENGTH_LONG).show()
            } finally { backupBusy = false }
        }
    }

    if (editing && selected != null) {
        AlertDialog(onDismissRequest={editing=false}, title={Text(if (recordId.isBlank()) "إضافة سجل" else "تعديل السجل")}, text={
            Column(verticalArrangement=Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value=recordId,onValueChange={recordId=it},label={Text("معرّف السجل")},singleLine=true)
                OutlinedTextField(value=recordJson,onValueChange={recordJson=it},label={Text("بيانات السجل بصيغة JSON")},minLines=5)
                if(editError.isNotBlank()) Text(editError,color=MaterialTheme.colorScheme.error)
            }
        }, confirmButton={TextButton(onClick={
            try {
                val obj=JSONObject(recordJson)
                if(recordId.isBlank()) throw IllegalArgumentException("أدخل معرّفاً للسجل")
                obj.put("id",recordId.trim())
                scope.launch { dao.put(HousingRecord(selected!!.key,recordId.trim(),obj.toString())); editing=false; recordId=""; recordJson="{}" }
            } catch(e:Exception) { editError=e.message ?: "صيغة JSON غير صحيحة" }
        }) { Text("حفظ") }}, dismissButton={TextButton(onClick={editing=false}) { Text("إلغاء") }})
    }

    Scaffold(topBar = {
        CenterAlignedTopAppBar(title = { Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text("إدارة السكن", fontWeight = FontWeight.Bold)
            Text(facility, style = MaterialTheme.typography.labelSmall)
        } }, navigationIcon = { Icon(Icons.Default.Home, contentDescription = null, modifier = Modifier.padding(start=16.dp)) })
    }) { padding ->
        if (selected == null) {
            LazyColumn(Modifier.fillMaxSize().padding(padding).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                item {
                    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer), modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(18.dp)) {
                            Text("مرحباً بك", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                            Text("نظام أصلي لإدارة السكن، يعمل بقاعدة بيانات محلية على الجهاز.")
                            Spacer(Modifier.height(12.dp))
                            OutlinedTextField(value=facilityInput, onValueChange={facilityInput=it}, label={Text("اسم المؤسسة")}, singleLine=true, modifier=Modifier.fillMaxWidth())
                            Button(onClick={ if(facilityInput.isNotBlank()) { facility=facilityInput.trim(); prefs.edit().putString("facility", facility).apply() } }, modifier=Modifier.align(Alignment.End)) { Text("حفظ الاسم") }
                        }
                    }
                }
                item {
                    Card(modifier=Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(16.dp)) {
                            Text("النسخ الاحتياطي ونقل البيانات", fontWeight=FontWeight.Bold, style=MaterialTheme.typography.titleMedium)
                            Text("استيراد نسخة JSON من إصدار الويب. تتم إضافة السجلات وتحديث المتطابق منها دون مسح السجلات الأخرى.", style=MaterialTheme.typography.bodySmall)
                            Spacer(Modifier.height(10.dp))
                            Row(horizontalArrangement=Arrangement.spacedBy(8.dp)) {
                                Button(onClick={exportLauncher.launch("housing-backup-${System.currentTimeMillis()}.json")}, enabled=!backupBusy, modifier=Modifier.weight(1f)) { Icon(Icons.Default.FileDownload, null); Spacer(Modifier.width(6.dp)); Text("تصدير") }
                                OutlinedButton(onClick={importLauncher.launch(arrayOf("application/json","text/json","text/plain"))}, enabled=!backupBusy, modifier=Modifier.weight(1f)) { Icon(Icons.Default.FileUpload, null); Spacer(Modifier.width(6.dp)); Text("استيراد") }
                            }
                            if (backupBusy) LinearProgressIndicator(Modifier.fillMaxWidth())
                        }
                    }
                }
                item { Text("وحدات النظام", style=MaterialTheme.typography.titleLarge, fontWeight=FontWeight.Bold) }
                items(modules) { module ->
                    Card(onClick={selected=module}, modifier=Modifier.fillMaxWidth()) {
                        Row(Modifier.padding(16.dp), verticalAlignment=Alignment.CenterVertically) {
                            Icon(module.icon, contentDescription=null, tint=MaterialTheme.colorScheme.primary, modifier=Modifier.size(30.dp))
                            Spacer(Modifier.width(14.dp))
                            Column(Modifier.weight(1f)) {
                                Text(module.title, fontWeight=FontWeight.SemiBold)
                                Text(module.description, style=MaterialTheme.typography.bodySmall, color=MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Icon(Icons.Default.ChevronLeft, contentDescription=null)
                        }
                    }
                }
                item { Text("يجري نقل بقية وظائف النظام الأصلي تدريجياً.", style=MaterialTheme.typography.bodySmall, color=MaterialTheme.colorScheme.secondary) }
            }
        } else {
            val module = selected!!
            val records by dao.observe(module.key).collectAsState(initial=emptyList())
            Column(Modifier.fillMaxSize().padding(padding).padding(18.dp)) {
                TextButton(onClick={selected=null}) { Icon(Icons.Default.ArrowForward, null); Text("رجوع") }
                Text(module.title, style=MaterialTheme.typography.headlineSmall, fontWeight=FontWeight.Bold)
                Text(module.description, color=MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(12.dp))
                Row(Modifier.fillMaxWidth(), verticalAlignment=Alignment.CenterVertically) { Text("السجلات المحفوظة: ${records.size}", fontWeight=FontWeight.SemiBold, modifier=Modifier.weight(1f)); Button(onClick={ recordId=""; recordJson="{}"; editError=""; editing=true }) { Icon(Icons.Default.Add, null); Spacer(Modifier.width(6.dp)); Text("إضافة") } }
                if(records.isEmpty()) Text("لا توجد سجلات في هذا القسم حالياً.", modifier=Modifier.padding(top=18.dp))
                else LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)) {
                    items(records) { record ->
                        val preview = try { val obj=JSONObject(record.payload); obj.keys().asSequence().filter { it != "id" }.take(3).joinToString(" • ") { key -> "$key: ${obj.optString(key)}" }.ifBlank { "سجل بدون تفاصيل" } } catch (_: Exception) { "سجل محفوظ" }
                        Card(Modifier.fillMaxWidth()) {
                            Column(Modifier.padding(14.dp)) {
                                Text(record.id, fontWeight=FontWeight.Bold)
                                Text(preview, style=MaterialTheme.typography.bodySmall, color=MaterialTheme.colorScheme.onSurfaceVariant)
                                Row(Modifier.fillMaxWidth(), horizontalArrangement=Arrangement.End) {
                                    TextButton(onClick={ recordId=record.id; recordJson=record.payload; editError=""; editing=true }) { Icon(Icons.Default.Edit, null); Text("تعديل") }
                                    TextButton(onClick={ scope.launch { dao.markDeleted(record.store,record.id) } }) { Icon(Icons.Default.Delete, null, tint=MaterialTheme.colorScheme.error); Text("حذف", color=MaterialTheme.colorScheme.error) }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
