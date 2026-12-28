import React,{useState} from 'react';
import {Image,StatusBar,Pressable,ScrollView,StyleSheet as S,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ages,questions} from './quiz';
import type {Player} from './profiles';

const avatars:Record<string,number>={
  rocket:require('./art/rocket.png'),star:require('./art/star-gold.png'),
  diamond:require('./art/diamond.png'),shield:require('./art/shield.png'),heart:require('./art/heart.png'),
};
export function Avatar({name,size=42}:{name?:string;size?:number}) {
  return <Image source={avatars[name??'rocket']??avatars.rocket} style={{width:size,height:size}} resizeMode="contain"/>;
}
export function Action({label,onPress,secondary=false}:{label:string;onPress:()=>void;secondary?:boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[s.action,secondary&&s.secondary]}>
    <Text style={{fontSize:16,fontWeight:'700',color:secondary?'#5926c2':'white'}}>{label}</Text>
  </Pressable>;
}
export function Splash() {
  return <View style={s.splash}>
    <Image source={require('./art/iq-play-box.png')} style={{width:224,height:224}} resizeMode="contain"/>
    <Text style={{color:'white',fontSize:26,letterSpacing:6}}>•••</Text>
  </View>;
}
function Scene({title}:{title:string}) {
  return <View style={s.scene}>
    <Image source={require('./art/header.png')} resizeMode="stretch" style={{position:'absolute',top:0,width:'100%',height:230}}/>
    <Image source={require('./art/iq-play-box-mark.png')} style={{width:74,height:74,borderRadius:18}}/>
    <Text style={{fontSize:25,color:'white',fontWeight:'800'}}>{title}</Text>
    <Text style={{color:'white'}}>IQ Play Box</Text>
  </View>;
}
export function PlayerForm({player,error,cancel,save}:{player?:Player;error:string;cancel?:()=>void;save:(name:string,age:string,avatar:string)=>void}) {
  const [name,setName]=useState(player?.nickname??'');
  const [age,setAge]=useState(player?.age??'');
  const [avatar,setAvatar]=useState(player?.avatar??'rocket');
  const [missing,setMissing]=useState(false);
  return <SafeAreaView style={s.root}><StatusBar barStyle="dark-content"/><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:30}}>
    <Scene title={player?'Edit your profile':'Create your player'}/>
    <View style={s.form}>
      <Text style={s.label}>Nickname</Text>
      <TextInput accessibilityLabel="Nickname" value={name} onChangeText={setName} placeholder="e.g. Star Player" placeholderTextColor="#867c9a" maxLength={18} style={s.field}/>
      <Text style={s.label}>Age group</Text>
      <View style={s.grid}>{ages.map(a=><Pressable key={a} accessibilityRole="radio" accessibilityState={{checked:a===age}}
        onPress={()=>{setAge(a);setMissing(false);}} style={[s.choice,{width:'48%'},a===age&&s.picked]}>
        <Text style={s.label}>{a.replace('-','–')} years</Text></Pressable>)}</View>
      <Text style={s.label}>Choose an avatar</Text>
      <View style={s.row}>{Object.keys(avatars).map(key=><Pressable key={key} accessibilityLabel={key} accessibilityRole="radio" accessibilityState={{checked:key===avatar}}
        onPress={()=>setAvatar(key)} style={[s.choice,{flex:1},key===avatar&&s.picked]}><Avatar name={key} size={34}/></Pressable>)}</View>
      {(missing||!!error)&&<Text accessibilityRole="alert" style={{color:'#ae2352'}}>{missing?'Choose an age group.':error}</Text>}
      <Action label={player?'Save profile':'Start playing'} onPress={()=>age?save(name,age,avatar):setMissing(true)}/>
      {cancel&&<Action label="Cancel" onPress={cancel} secondary/>}
      <Text style={s.note}>No account needed. Saved on this device.</Text>
    </View>
  </ScrollView></SafeAreaView>;
}
export function Picker({players,choose,add}:{players:readonly Player[];choose:(id:string)=>void;add:()=>void}) {
  return <SafeAreaView style={s.root}><StatusBar barStyle="dark-content"/><ScrollView contentContainerStyle={{paddingBottom:28}}>
    <Scene title="Who’s playing?"/>
    <View style={s.form}>{players.map(p=><Pressable key={p.id} style={[s.row,s.field]} onPress={()=>choose(p.id)}>
      <Avatar name={p.avatar}/><Text style={[s.label,{flex:1}]}>{p.nickname}</Text><Text style={s.note}>{p.age??''}  ›</Text>
    </Pressable>)}
    {players.length<8&&<Action label="+ Add player" onPress={add}/>}</View>
  </ScrollView></SafeAreaView>;
}

export function Activities({age,edit,finish,earned,previous}:{age?:string;edit:()=>void;finish:(score:number)=>Promise<void>;earned:boolean;previous:number|null}) {
  const [index,setIndex]=useState(-1);
  const [answer,setAnswer]=useState('');
  const [score,setScore]=useState(0);
  const [busy,setBusy]=useState(false);
  const tasks=age?questions(age):[];
  const q=tasks[index];
  const start=()=>{setAnswer('');setScore(0);setIndex(0);};
  async function next() {
    if (!answer || busy) {return;}
    const total=score+Number(answer===q.correct);
    if (index===11) {
      setBusy(true);
      try {await finish(total);} catch {return;} finally {setBusy(false);}
    }
    setScore(total);setAnswer('');setIndex(index+1);
  }
  return <View style={[s.form,{marginTop:0,width:'100%',paddingVertical:24}]}>
    <View style={{alignItems:'center'}}><Avatar name={index===12?'star':'rocket'} size={68}/></View>
    <Text style={s.title}>Skills check</Text>
    {index===-1?<><Text style={s.note}>{age?'12 short puzzles for ages '+age+'. Take your time.':'Select an age group in your profile to start.'}</Text>
      {previous!==null&&<Text style={s.note}>Last score · {previous}/12</Text>}
      <Text style={s.note}>{earned?'Today’s reward collected. Practice again anytime.':'Finish to earn 5 test diamonds once a day.'}</Text>
      <Action label={age?'Start skills check':'Edit profile'} onPress={age?start:edit}/></>:index===12?
      <><Text style={s.title}>{score} / 12 correct</Text><Text style={s.note}>Your result is saved on this device.</Text><Action label="Practice again" onPress={start}/></>:
      <><Text style={s.note}>Question {index+1} of 12</Text>
        <View style={{height:7,borderRadius:6,backgroundColor:'#ece5ff'}}><View style={{height:7,borderRadius:6,backgroundColor:'#7843ee',width:`${(index+1)/12*100}%`}}/></View>
        <Text style={s.title}>{q.text}</Text>
        {q.choices.map(c=><Pressable key={c} disabled={!!answer} style={[s.choice,!!answer&&c===q.correct&&{backgroundColor:'#c9fae7'},answer===c&&c!==q.correct&&{backgroundColor:'#ffe0ea'}]} onPress={()=>setAnswer(c)}><Text style={s.label}>{c}</Text></Pressable>)}
        {!!answer&&<><Text style={s.note}>{q.correct===answer?'Correct!':'The answer is '+q.correct}</Text>
          <Action label={busy?'Saving…':index===11?'See results':'Next question'} onPress={()=>void next()}/></>}
      </>}
  </View>;
}

const s=S.create({
  root:{flex:1,backgroundColor:'#eeeaff'},
  splash:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#602ce6'},
  scene:{backgroundColor:'#692aee',alignItems:'center',paddingTop:22,paddingBottom:50,gap:5,overflow:'hidden',borderBottomLeftRadius:30,borderBottomRightRadius:30},
  form:{backgroundColor:'white',borderRadius:23,gap:12,width:'93%',maxWidth:460,alignSelf:'center',marginTop:-31,padding:17,elevation:5},
  label:{fontSize:16,color:'#241740',fontWeight:'700'},
  field:{fontSize:16,color:'#241740',borderWidth:1,borderColor:'#d5cbee',borderRadius:14,padding:12,minHeight:48},
  action:{backgroundColor:'#6d31e8',minHeight:50,borderRadius:15,alignItems:'center',justifyContent:'center',borderBottomWidth:3,borderColor:'#4619ae'},
  secondary:{backgroundColor:'#eee9ff',borderColor:'#d7cdfc'},
  row:{flexDirection:'row',gap:7,alignItems:'center'},
  grid:{flexDirection:'row',justifyContent:'space-between',rowGap:7,flexWrap:'wrap'},
  choice:{backgroundColor:'#f6f4ff',minHeight:49,alignItems:'center',justifyContent:'center',borderColor:'#e6e1f5',borderWidth:2,borderRadius:14},
  picked:{backgroundColor:'#ede5ff',borderColor:'#7543ee'},
  title:{fontSize:23,fontWeight:'800',color:'#20163b',textAlign:'center'},
  note:{textAlign:'center',fontSize:14,lineHeight:20,color:'#655d79'},
});
