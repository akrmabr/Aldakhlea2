package com.akrmabr.housing

import android.os.Bundle
import android.content.Context
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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

private data class Module(val key: String, val title: String, val description: String, val icon: androidx.compose.ui.graphics.vector.ImageVector)
private val modules = listOf(
    Module("students","إدارة الطلاب","ملفات الطلاب والبيانات الجامعية",Icons.Default.School),
    Module("buildings","المباني والغرف والأسرة","تعريف المباني والغرف والطاقة الاستيعابية",Icons.Default.Apartment),
    Module("allocations","التسكين والنقل والإخلاء","إدارة أماكن الإقامة وحركة الطلاب",Icons.Default.Bed),
    Module("invoices","الفواتير والحسابات","الرسوم والمستحقات المالية",Icons.Default.Receipt),
    Module("payments","المدفوعات والإيصالات","تسجيل الدفعات ومتابعة التحصيل",Icons.Default.Payments),
    Module("employees","الموظفون والعاملون","العاملون ومجموعات وجداول الدوام",Icons.Default.Groups),
    Module("maintenance","الصيانة","بلاغات ومتابعة أعمال الصيانة",Icons.Default.Build),
    Module("product_requests","طلبات المنتجات","طلبات واحتياجات السكن",Icons.Default.Inventory2),
    Module("violations","المخالفات","تسجيل ومتابعة المخالفات",Icons.Default.Gavel),
    Module("visitors","الزيارات","سجل الزوار والزيارات",Icons.Default.Badge),
    Module("users","المستخدمون والصلاحيات","إدارة حسابات النظام",Icons.Default.ManageAccounts),
    Module("reports","التقارير والإحصائيات","ملخصات وتقارير تشغيلية",Icons.Default.Analytics),
    Module("settings","الإعدادات والنسخ الاحتياطي","هوية المؤسسة والنسخ الاحتياطي والمزامنة",Icons.Default.Settings)
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dao = HousingDatabase.get(this).dao()
        setContent { CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) { MaterialTheme(colorScheme = lightColorScheme(primary = androidx.compose.ui.graphics.Color(0xFF126B58))) { HousingApp(dao) } } }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HousingApp(dao: HousingDao) {
    var selected by remember { mutableStateOf<Module?>(null) }
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("housing_brand", Context.MODE_PRIVATE) }
    var facility by remember { mutableStateOf(prefs.getString("facility", "اسم المؤسسة") ?: "اسم المؤسسة") }
    var facilityInput by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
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
                item { Text("نسخة تأسيسية: وحدات الواجهة وقاعدة Room المحلية قيد استكمال وظائفها.", style=MaterialTheme.typography.bodySmall, color=MaterialTheme.colorScheme.secondary) }
            }
        } else {
            val module = selected!!
            val records by dao.observe(module.key).collectAsState(initial=emptyList())
            Column(Modifier.fillMaxSize().padding(padding).padding(18.dp)) {
                TextButton(onClick={selected=null}) { Icon(Icons.Default.ArrowForward, null); Text("رجوع") }
                Text(module.title, style=MaterialTheme.typography.headlineSmall, fontWeight=FontWeight.Bold)
                Text(module.description, color=MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(12.dp))
                Text("السجلات المحفوظة: ${records.size}", fontWeight=FontWeight.SemiBold)
                if(records.isEmpty()) Text("لا توجد سجلات معروضة بعد. لم يتم استيراد بيانات النسخة السابقة تلقائياً.", modifier=Modifier.padding(top=18.dp))
                else LazyColumn { items(records) { Text(it.payload, Modifier.padding(8.dp)) } }
            }
        }
    }
}
