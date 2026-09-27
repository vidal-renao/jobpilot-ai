import "server-only";
import { Document, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { CvSnapshot } from "@/lib/domain/cvs/snapshot";
const styles=StyleSheet.create({ page:{padding:40,fontSize:10,fontFamily:"Helvetica",lineHeight:1.4,color:"#142033"}, name:{fontSize:22,fontWeight:700,lineHeight:1.2,marginBottom:6}, title:{fontSize:13,lineHeight:1.3,marginBottom:8}, contact:{fontSize:9,color:"#475569",marginBottom:12}, section:{fontSize:12,fontWeight:700,marginTop:14,marginBottom:6,borderBottomWidth:1,borderBottomColor:"#cbd5e1",paddingBottom:4}, item:{marginBottom:9}, label:{fontWeight:700}, footer:{position:"absolute",bottom:18,right:40,width:80,lineHeight:1.2,fontSize:8,textAlign:"right",color:"#64748b"} });
export async function renderCvPdf(snapshot:CvSnapshot) {
  return renderToBuffer(<Document title={`${snapshot.person.name} — CV`} author={snapshot.person.name}>
    <Page size="A4" style={styles.page}>
      <Text style={styles.name}>{snapshot.person.name}</Text><Text style={styles.title}>{snapshot.person.title}</Text>
      <Text style={styles.contact}>{snapshot.person.contact.join(" · ")}</Text>
      {snapshot.person.summary && <Text>{snapshot.person.summary}</Text>}
      {snapshot.sections.map((section)=><View key={section.title}><Text style={styles.section} minPresenceAhead={35}>{section.title}</Text>
        {["Habilidades", "Idiomas"].includes(section.title) ? <Text>{section.items.map(item => section.title === "Idiomas" ? `${item.label}: ${item.detail}` : item.label).join(" · ")}</Text> : section.items.map((item)=><View key={item.sourceId} style={styles.item} wrap={item.label.length + item.detail.length + item.body.length + item.bullets.join("").length >= 1800}>
          <Text style={styles.label} minPresenceAhead={48}>{item.label}</Text>
          {(item.detail || item.period) && <Text>{[item.detail,item.period].filter(Boolean).join(" · ")}</Text>}
          {item.body && <Text>{item.body}</Text>}{item.bullets.map((bullet,i)=><Text key={i}>• {bullet}</Text>)}
        </View>)}
      </View>)}
      <Text fixed style={styles.footer} render={({pageNumber,totalPages})=>`${pageNumber} / ${totalPages}`} />
    </Page>
  </Document>);
}
